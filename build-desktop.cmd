@echo off
setlocal
cd /d "%~dp0"
set SDK=.sdk12\sdk
if not exist "%SDK%\lib\net462\Microsoft.Web.WebView2.WinForms.dll" (
 powershell -NoProfile -Command "$ErrorActionPreference='Stop'; New-Item -ItemType Directory -Force .sdk12 | Out-Null; Invoke-WebRequest -UseBasicParsing 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' -OutFile .sdk12/sdk.zip; Expand-Archive .sdk12/sdk.zip .sdk12/sdk -Force"
 if errorlevel 1 exit /b 1
)
copy /Y "%SDK%\lib\net462\Microsoft.Web.WebView2.Core.dll" . >nul
copy /Y "%SDK%\lib\net462\Microsoft.Web.WebView2.WinForms.dll" . >nul
copy /Y "%SDK%\runtimes\win-x64\native\WebView2Loader.dll" . >nul
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /platform:x64 /target:winexe /win32icon:LabCurrent.ico /out:LabCurrent.exe /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll Desktop.cs
