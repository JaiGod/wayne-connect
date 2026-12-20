# Wayne Connect for Windows

This x64 Windows Forms app opens the six pages from the repository’s `docs` directory in a dedicated WebView2 window. The app includes the directory, event schedules and audio. WebView2 stores preferences and My List in a separate profile on the computer.

## Install or run

Use Windows 10 or 11 x64 with .NET Framework 4.8 and [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The builds are unsigned.

- Run `Wayne-Connect-Setup.exe` for a per-user installation with Start menu and desktop shortcuts.
- Or extract all of `Wayne-Connect-Portable.zip` and open `WayneConnect.exe` in the extracted folder.

Close the app before updating. To remove an installation, remove the two shortcuts and the Wayne Connect folder in `%LOCALAPPDATA%\Programs`. Earlier installs may be saved alongside it as backups ending in `.old`. Remove `%LOCALAPPDATA%\WayneConnect\Profile` only if you also want to erase saved data.

## Build from source

Run from the repository root in PowerShell.

```powershell
.\desktop\build.ps1
```

Outputs appear in `desktop\out`. The script uses the .NET Framework x64 compiler and downloads [Microsoft.Web.WebView2 1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) from NuGet. You can pass `-SdkDirectory` with an extracted WebView2 SDK for an offline build. If you edited the web source, run `python build.py` with Python 3.12 or later first to refresh the generated pages.

External links use the Windows default handlers. Shared resource URLs and translation requests point to the public site, configurable with `-PublicSite` at build time. The map, remote AI endpoint, external links, web fonts and translation require network access. The app keeps the repository’s local guide fallback and does not include server keys.

## Smoke test

Run in a clean temporary folder. Exit code 0 means all six local pages completed navigation with HTTP 200. Exit code 2 indicates a navigation failure. Exit code 3 indicates initialization failed.

```powershell
$test = Join-Path $env:TEMP ([Guid]::NewGuid().ToString('N'))
Start-Process .\desktop\out\Wayne-Connect-Setup.exe -ArgumentList "--extract `"$test`"" -Wait
$run = Start-Process (Join-Path $test WayneConnect.exe) -ArgumentList '--smoke-test' -PassThru -Wait
$run.ExitCode
```
