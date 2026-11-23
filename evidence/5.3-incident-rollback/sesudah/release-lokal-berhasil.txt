ariq@LAPTOP-90NM0QAD:/mnt/c/Users/Ariq/booking-donor-devsecops$ ansible-playbook -i ansible/inventory.ini ansible/release.yml

PLAY [Rilis Donorly dengan automated rollback] ****************************************

TASK [Ambil hash commit HEAD sebagai versi baru] **************************************
[WARNING]: Host 'lokal' is using the discovered Python interpreter at '/usr/bin/python3.12', but future installation of another Python interpreter could cause a different interpreter to be discovered. See https://docs.ansible.com/ansible-core/2.21/reference_appendices/interpreter_discovery.html for more information.
ok: [lokal]

TASK [Tetapkan versi baru] ************************************************************
ok: [lokal]

TASK [Cari container backend yang sedang berjalan] ************************************
ok: [lokal]

TASK [Baca nama image yang sedang berjalan] *******************************************
ok: [lokal]

TASK [Tetapkan versi sebelumnya (target rollback)] ************************************
ok: [lokal]

TASK [Pastikan ada versi sehat yang bisa dituju saat rollback] ************************
ok: [lokal] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [Tampilkan rencana rilis] ********************************************************
ok: [lokal] => {
    "msg": "Rilis f2bd167 -> 4748a2c"
}

TASK [Siapkan folder backup] **********************************************************
changed: [lokal]

TASK [Tetapkan nama file backup] ******************************************************
ok: [lokal]

TASK [Backup database sebelum rilis (pg_dump)] ****************************************
changed: [lokal]

TASK [Build image versi baru] *********************************************************
changed: [lokal]

TASK [Jalankan versi baru dan tunggu semua healthcheck lolos] *************************
changed: [lokal]

TASK [Tandai bahwa database akan diubah oleh migrasi] *********************************
ok: [lokal]

TASK [Jalankan migrasi database] ******************************************************
changed: [lokal]

TASK [Smoke test - nginx dan WAF hidup] ***********************************************
ok: [lokal]

TASK [Smoke test - halaman login frontend tampil] *************************************
ok: [lokal]

TASK [Smoke test - API backend menjawab dan autentikasi berjalan (401 tanpa token)] ***
ok: [lokal]

TASK [Rilis berhasil] *****************************************************************
ok: [lokal] => {
    "msg": "Rilis 4748a2c berhasil menggantikan f2bd167."
}

PLAY RECAP ****************************************************************************
lokal                      : ok=18   changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0