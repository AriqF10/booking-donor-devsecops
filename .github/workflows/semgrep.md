Run semgrep scan --config p/owasp-top-ten --config p/php --config p/javascript --error
               
               
┌─────────────┐
│ Scan Status │
└─────────────┘
  Scanning 143 files tracked by git with 564 Code rules:
                                                                                                                        
  Language      Rules   Files          Origin      Rules                                                                
 ─────────────────────────────        ───────────────────                                                               
  <multilang>      14     143          Community     564                                                                
  php              23      68                                                                                           
  ts               74      12                                                                                           
  json              3       7                                                                                           
  html              1       7                                                                                           
  yaml             24       4                                                                                           
  js               68       2                                                                                           
  dockerfile        4       2                                                                                           
                                                                                                                        
                    
                    
┌──────────────────┐
│ 13 Code Findings │
└──────────────────┘
                                  
    .github/workflows/security.yml
    ❯❱ yaml.github-actions.security.github-actions-mutable-action-tag.github-actions-mutable-action-tag
          ❰❰ Blocking ❱❱
          GitHub Actions step uses a mutable tag or branch reference. Tags and branch names can be silently   
          repointed by the action owner, enabling supply-chain attacks — as seen in the trivy-action and kics-
          github-action compromises. Pin the reference to a full 40-character commit SHA instead, e.g. `uses: 
          actions/checkout@8ade135a41bc03ea155e62e844d188df1ea18608`.                                         
          Details: https://sg.run/2LgAL                                                                       
                                                                                                              
           12┆ - uses: actions/checkout@v4
            ⋮┆----------------------------------------
           16┆ uses: gitleaks/gitleaks-action@v2
            ⋮┆----------------------------------------
           27┆ - uses: actions/checkout@v4
            ⋮┆----------------------------------------
           28┆ - uses: actions/setup-node@v4
            ⋮┆----------------------------------------
           41┆ - uses: actions/checkout@v4
            ⋮┆----------------------------------------
           42┆ - uses: actions/setup-node@v4
            ⋮┆----------------------------------------
           57┆ - uses: actions/checkout@v4
            ⋮┆----------------------------------------
           58┆ - uses: shivammathur/setup-php@v2
            ⋮┆----------------------------------------
           68┆ - uses: actions/checkout@v4
                      
    backend/Dockerfile
   ❯❯❱ dockerfile.security.missing-user.missing-user
          ❰❰ Blocking ❱❱
          By not specifying a USER, a program in the container may run as 'root'. This is a security hazard.
          If an attacker can control a process running as root, they may have control over the container.   
          Ensure that the last USER in a Dockerfile is a USER other than 'root'.                            
          Details: https://sg.run/Gbvn                                                                      
                                                                                                            
           ▶▶┆ Autofix ▶ USER non-root CMD ["php", "spark", "serve", "--host", "0.0.0.0", "--port", "8080"]
           15┆ CMD ["php", "spark", "serve", "--host", "0.0.0.0", "--port", "8080"]
                       
    frontend/Dockerfile
   ❯❯❱ dockerfile.security.missing-user.missing-user
          ❰❰ Blocking ❱❱
          By not specifying a USER, a program in the container may run as 'root'. This is a security hazard.
          If an attacker can control a process running as root, they may have control over the container.   
          Ensure that the last USER in a Dockerfile is a USER other than 'root'.                            
          Details: https://sg.run/Gbvn                                                                      
                                                                                                            
           ▶▶┆ Autofix ▶ USER non-root CMD ["npm", "run", "dev"]
            7┆ CMD ["npm", "run", "dev"]
                      
    nginx/default.conf
    ❯❱ generic.nginx.security.request-host-used.request-host-used
          ❰❰ Blocking ❱❱
          '$http_host' and '$host' variables may contain a malicious value from attacker controlled 'Host'
          request header. Use an explicitly configured host value or a allow list for validation.         
          Details: https://sg.run/4x3Z                                                                    
                                                                                                          
            7┆ proxy_set_header Host $host;
            ⋮┆----------------------------------------
           14┆ proxy_set_header Host $host;

                
                
┌──────────────┐
│ Scan Summary │
└──────────────┘
✅ Scan completed successfully.
 • Findings: 13 (13 blocking)
 • Rules run: 143
 • Targets scanned: 143
 • Parsed lines: ~100.0%
 • Scan skipped: 
   ◦ Files matching .semgrepignore patterns: 10
 • Scan was limited to files tracked by git
 • For a detailed list of skipped files and lines, run semgrep with the --verbose flag
Ran 143 rules on 143 files: 13 findings.
Error: Process completed with exit code 1.