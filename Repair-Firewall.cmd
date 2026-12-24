@echo off
setlocal
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "$ErrorActionPreference='Stop';$f=Join-Path ([Environment]::SystemDirectory) 'LogFiles\Firewall\pfirewall.log';try{Get-Content -LiteralPath $f -Tail 1|Out-Null;Write-Host 'Firewall log already readable.';exit 0}catch [UnauthorizedAccessException]{};$sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value;$p=Start-Process -FilePath (Join-Path ([Environment]::SystemDirectory) 'icacls.exe') -ArgumentList $f,'/grant',('*'+$sid+':(R)') -Verb RunAs -WindowStyle Hidden -PassThru -Wait;if($p.ExitCode){throw 'Access repair failed'};Get-Content -LiteralPath $f -Tail 1|Out-Null;Write-Host 'Current firewall log readable. Monitoring resumes automatically.'"
if errorlevel 1 pause

