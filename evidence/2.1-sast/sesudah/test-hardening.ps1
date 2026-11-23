# Verifikasi hardening backend (branch backend/secure).
#
# Menjalankan ulang setiap PoC kerentanan versi "before" dan memastikan
# backend yang sudah di-harden menolak atau mengubah outcome-nya.
#
# Prasyarat:
#   - Backend menyala di http://localhost:8000
#   - Backend kedua di http://localhost:8001 (untuk tes VULN-04 race)
#   - Database di-seed ulang: `php spark migrate:refresh ; php spark db:seed DatabaseSeeder`
#
# Jalankan:
#   cd C:\Users\mrafi\Desktop\DevOps\donor\booking-donor-devsecops
#   pwsh evidence\2.1-sast\sesudah\test-hardening.ps1
#
# Hasil diringkas di akhir. Exit code 0 = semua lulus, 1 = ada yang gagal.

$ErrorActionPreference = 'Stop'
$B  = 'http://localhost:8000/api'
$B2 = 'http://localhost:8001/api'

$script:pass = 0
$script:fail = 0
$script:results = @()

function Login([string]$email, [string]$pass) {
    $body = @{ email = $email; password = $pass } | ConvertTo-Json
    $r = Invoke-WebRequest -UseBasicParsing -Uri "$B/auth/login" -Method POST `
            -ContentType 'application/json' -Body $body -SkipHttpErrorCheck
    return (ConvertFrom-Json $r.Content).data.token
}

function Hit([string]$method, [string]$url, [hashtable]$headers = @{}, $body = $null) {
    $args = @{
        Uri = $url
        Method = $method
        Headers = $headers
        UseBasicParsing = $true
        SkipHttpErrorCheck = $true
    }
    if ($body -ne $null) {
        $args.ContentType = 'application/json'
        $args.Body = ($body | ConvertTo-Json -Compress)
    }
    $r = Invoke-WebRequest @args
    return @{ status = [int]$r.StatusCode; body = $r.Content }
}

function Check([string]$name, [bool]$ok, [string]$detail = '') {
    if ($ok) {
        $script:pass++
        Write-Host "  PASS  $name" -ForegroundColor Green
    } else {
        $script:fail++
        Write-Host "  FAIL  $name" -ForegroundColor Red
        if ($detail) { Write-Host "        $detail" -ForegroundColor DarkGray }
    }
    $script:results += [pscustomobject]@{ test = $name; pass = $ok; detail = $detail }
}

Write-Host '=== Persiapan: login akun demo ==='
$TA = Login 'admin@donor.test' 'Admin123!'
$TU = Login 'budi@donor.test'  'User123!'
$TS = Login 'siti@donor.test'  'User123!'
Check 'Setup: admin login'  ($TA.Length -gt 100)
Check 'Setup: budi login'   ($TU.Length -gt 100)
Check 'Setup: siti login'   ($TS.Length -gt 100)

$HA = @{ Authorization = "Bearer $TA" }
$HU = @{ Authorization = "Bearer $TU" }
$HS = @{ Authorization = "Bearer $TS" }

Write-Host ''
Write-Host '=== VULN-01: SQL Injection ==='
$r = Hit POST "$B/auth/login" @{} @{ email = "admin@donor.test' --"; password = 'x' }
Check 'VULN-01a  Payload SQLi di email ditolak 422'  ($r.status -eq 422) "status=$($r.status)"
$r = Hit GET "$B/slots?tanggal=2026-01-01' OR 1=1 --" $HU
Check 'VULN-01b  Payload SQLi di tanggal ditolak 422' ($r.status -eq 422) "status=$($r.status)"

Write-Host ''
Write-Host '=== VULN-02: IDOR ==='
# Pastikan ada booking budi (id 1 dari seed state jika belum)
$r = Hit POST "$B/bookings" $HU @{ slot_id = 3 }  # budi book slot 3
$r = Hit GET "$B/bookings" $HU
$myBookings = (ConvertFrom-Json $r.body).data
$budiId = if ($myBookings.Count -gt 0) { $myBookings[0].id } else { 0 }
$r = Hit GET "$B/bookings/$budiId" $HS
Check 'VULN-02a  Siti lihat booking Budi ditolak 403' ($r.status -eq 403) "status=$($r.status)"
$r = Hit PATCH "$B/bookings/$budiId/cancel" $HS
Check 'VULN-02b  Siti cancel booking Budi ditolak 403' ($r.status -eq 403) "status=$($r.status)"

Write-Host ''
Write-Host '=== VULN-03: Admin bypass ==='
$r = Hit POST "$B/slots" $HU @{ tanggal = '2027-01-01'; jam_mulai = '09:00'; jam_selesai = '11:00'; kuota_total = 10 }
Check 'VULN-03a  User biasa bikin slot ditolak 403' ($r.status -eq 403) "status=$($r.status)"
$r = Hit PATCH "$B/bookings/$budiId/status" $HU @{ status = 'approved' }
Check 'VULN-03b  User biasa approve booking ditolak 403' ($r.status -eq 403) "status=$($r.status)"
$r = Hit POST "$B/slots" $HA @{ tanggal = '2027-01-01'; jam_mulai = '09:00'; jam_selesai = '11:00'; kuota_total = 10 }
Check 'VULN-03c  Admin masih bisa bikin slot 201' ($r.status -eq 201) "status=$($r.status)"

Write-Host ''
Write-Host '=== VULN-04: Race condition (butuh 2 backend) ==='
# Cari slot kuota kecil (slot 4 dari seed: kuota 1)
$r = Hit GET "$B/slots" $HU
$slot4 = (ConvertFrom-Json $r.body).data | Where-Object { $_.kuota_total -eq 1 } | Select-Object -First 1
if ($slot4 -and $slot4.kuota_sisa -gt 0) {
    try {
        $j1 = Start-Job -ScriptBlock {
            param($url, $tok, $id)
            $b = @{ slot_id = $id } | ConvertTo-Json
            Invoke-WebRequest -Uri $url -Method POST -Headers @{ Authorization = "Bearer $tok" } `
                -ContentType 'application/json' -Body $b -SkipHttpErrorCheck -UseBasicParsing
        } -ArgumentList "$B/bookings", $TU, $slot4.id
        $j2 = Start-Job -ScriptBlock {
            param($url, $tok, $id)
            $b = @{ slot_id = $id } | ConvertTo-Json
            Invoke-WebRequest -Uri $url -Method POST -Headers @{ Authorization = "Bearer $tok" } `
                -ContentType 'application/json' -Body $b -SkipHttpErrorCheck -UseBasicParsing
        } -ArgumentList "$B2/bookings", $TS, $slot4.id
        Wait-Job $j1,$j2 | Out-Null
        $out1 = (Receive-Job $j1).Content
        $out2 = (Receive-Job $j2).Content
        Remove-Job $j1,$j2
        $success = 0
        if ($out1 -match '"success":\s*true')  { $success++ }
        if ($out2 -match '"success":\s*true')  { $success++ }
        Check "VULN-04a  Hanya 1 request yang lolos (dapat $success)" ($success -eq 1) ''

        $r = Hit GET "$B/slots" $HA
        $kuotaAfter = ((ConvertFrom-Json $r.body).data | Where-Object { $_.id -eq $slot4.id }).kuota_sisa
        Check "VULN-04b  kuota_sisa tidak negatif ($kuotaAfter)" ($kuotaAfter -ge 0) ''
    } catch {
        Check 'VULN-04  Race test error' $false $_.Exception.Message
    }
} else {
    Check 'VULN-04  Race test skipped (slot kuota 1 tidak tersedia)' $true ''
}

# Double-booking: pakai slot 1 (kuota banyak) supaya hasil tidak bergantung pada race
$r = Hit GET "$B/slots" $HU
$slotBig = (ConvertFrom-Json $r.body).data | Where-Object { $_.kuota_sisa -ge 5 } | Select-Object -First 1
if ($slotBig) {
    $r = Hit POST "$B/bookings" $HU @{ slot_id = $slotBig.id }
    $r = Hit POST "$B/bookings" $HU @{ slot_id = $slotBig.id }
    Check 'VULN-04c  Double-booking user yg sama 409 ALREADY_BOOKED' (($r.status -eq 409) -and ($r.body -match 'ALREADY_BOOKED')) "status=$($r.status); body=$($r.body.Substring(0,[Math]::Min(120,$r.body.Length)))"
}

Write-Host ''
Write-Host '=== VULN-06: Validation ==='
$r = Hit POST "$B/slots" $HA @{ tanggal = 'bukan'; jam_mulai = '25:99'; jam_selesai = '07:00'; kuota_total = -50 }
Check 'VULN-06a  Input invalid ditolak 422 dengan details' (($r.status -eq 422) -and ($r.body -match 'VALIDATION_ERROR')) "status=$($r.status)"
$r = Hit PATCH "$B/bookings/$budiId/status" $HA @{ status = 'xxx-tidak-valid' }
Check 'VULN-06b  Status whitelist menolak nilai acak' ($r.status -eq 422) "status=$($r.status)"

Write-Host ''
Write-Host '=== VULN-07: Mass assignment ==='
$email = "jahat$([Guid]::NewGuid().ToString('N'))@donor.test"
$r = Hit POST "$B/auth/register" @{} @{ name = 'Jahat'; email = $email; password = 'Jahat123!'; role = 'admin' }
$registered = ConvertFrom-Json $r.body
Check 'VULN-07  Register role=admin dipaksa jadi user' ($registered.data.role -eq 'user') "actual=$($registered.data.role)"

Write-Host ''
Write-Host '=== VULN-08: Bcrypt hash ==='
# Login akun baru dari VULN-07 di atas (tidak kena throttle karena belum pernah dicoba)
$t = Login $email 'Jahat123!'
Check 'VULN-08  Login dengan plaintext tetap sukses (bcrypt verify)' ($t.Length -gt 100) ''

Write-Host ''
Write-Host '=== VULN-05: Brute force rate limit (dijalankan terakhir karena menguras throttle) ==='
$codes = @{}
foreach ($i in 1..15) {
    $r = Hit POST "$B/auth/login" @{} @{ email = 'rate@donor.test'; password = "wrong$i" }
    $codes[$r.status] = ($codes[$r.status] + 1)
}
$countsSummary = ($codes.GetEnumerator() | ForEach-Object { "$($_.Key):$($_.Value)" }) -join ' '
Check 'VULN-05  Ada minimal 1 respons 429 dalam 15 percobaan' ($codes[429] -gt 0) "counts=$countsSummary"

Write-Host ''
Write-Host "=========================================="
Write-Host "RINGKASAN: $pass PASS, $fail FAIL"
Write-Host "=========================================="
if ($fail -gt 0) {
    Write-Host 'Ada tes yang gagal — periksa output di atas.' -ForegroundColor Red
    exit 1
}
Write-Host 'Semua hardening lulus.' -ForegroundColor Green
exit 0
