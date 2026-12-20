# Windows x64, PowerShell 5.1 or later. Run from a checkout containing docs/.
param([string]$SdkDirectory="", [string]$PublicSite="https://jaigod.github.io/wayne-connect/")
$ErrorActionPreference="Stop"
$base=Split-Path $PSScriptRoot -Parent
$dest=Join-Path $PSScriptRoot "out"
$build=Join-Path ([IO.Path]::GetTempPath()) ("WayneBuild-"+[Guid]::NewGuid().ToString("N"))
$app=Join-Path $build "app"
New-Item -ItemType Directory -Force $app,$dest | Out-Null
$csc=Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (!$SdkDirectory) {
    $version='1.0.2903.40'
    $zip=Join-Path $build "sdk.zip"
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $zip
    $SdkDirectory=Join-Path $build "sdk"
    [IO.Compression.ZipFile]::ExtractToDirectory($zip,$SdkDirectory)
}
foreach($file in "Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"){
    $candidates=@("$SdkDirectory\lib\net462\$file","$SdkDirectory\runtimes\win-x64\native\$file","$SdkDirectory\$file")
    $from=$candidates | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1
    if(!$from){throw "Missing $file in WebView2 SDK"}
    if((Get-AuthenticodeSignature -FilePath $from).SignerCertificate.Subject -notmatch 'Microsoft Corporation'){throw "Expected Microsoft-signed $file"}
    Copy-Item -LiteralPath $from -Destination $app
}
Copy-Item -LiteralPath "$base\docs" -Destination "$app\docs" -Recurse
$utf8=New-Object Text.UTF8Encoding($false)
if($PublicSite -notmatch '^https://[a-zA-Z0-9./_-]+/$'){throw "Provide a public HTTPS base URL ending in /"}
# Local navigation stays inside the window. Shared links use the public site.
$js="$app\docs\assets\app.js"
$content=[IO.File]::ReadAllText($js).Replace('if ("serviceWorker" in navigator','if (location.hostname !== "wayneconnect.localhost" && "serviceWorker" in navigator')
$content=$content.Replace('!/localhost|127\.0\.0\.1/.test(location.hostname)','location.hostname === "wayneconnect.localhost"').Replace('encodeURIComponent(location.href)',"encodeURIComponent('$PublicSite'+location.pathname.split('/').pop())")
[IO.File]::WriteAllText($js,$content,$utf8)
$js="$app\docs\assets\interactive.js"
[IO.File]::WriteAllText($js,[IO.File]::ReadAllText($js).Replace(', location.href).href',", '$PublicSite').href"),$utf8)
[IO.File]::WriteAllText("$app\wayne-app.marker","Wayne Connect Desktop 1.0",$utf8)
# Draw the same pin and house as docs/assets/icon.svg at Windows icon sizes.
$icon="$build\Wayne.ico"
$writer=[IO.BinaryWriter]::new([IO.File]::Create($icon))
$sizes=16,24,32,48,64,128,256
$writer.Write([uint16]0);$writer.Write([uint16]1);$writer.Write([uint16]$sizes.Length)
$offset=6+16*$sizes.Length
$images=@()
foreach($s in $sizes) {
    $img=[Drawing.Bitmap]::new($s,$s)
    $g=[Drawing.Graphics]::FromImage($img)
    $g.SmoothingMode='AntiAlias'
    $g.ScaleTransform(($s/48.0),($s/48.0))
    $box=[Drawing.Drawing2D.GraphicsPath]::new()
    $box.AddArc(0,0,24,24,180,90);$box.AddArc(24,0,24,24,270,90)
    $box.AddArc(24,24,24,24,0,90);$box.AddArc(0,24,24,24,90,90)
    $g.FillPath([Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml("#0b5470")),$box)
    $pin=[Drawing.Drawing2D.GraphicsPath]::new()
    $pin.AddBezier(24,9,17,9,12,14,12,21)
    $pin.AddBezier(12,21,12,29,24,39,24,39)
    $pin.AddBezier(24,39,24,39,36,29,36,21)
    $pin.AddBezier(36,21,36,14,31,9,24,9)
    $g.FillPath([Drawing.Brushes]::FloralWhite,$pin)
    $pts=[Drawing.Point[]]@('17,23','24,17','31,23','31,29','26,29','26,25','22,25','22,29','17,29')
    $g.FillPolygon([Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml("#c2410c")),$pts)
    $m=[IO.MemoryStream]::new();$img.Save($m,[Drawing.Imaging.ImageFormat]::Png)
    $images+=,($m.ToArray())
    $writer.Write([byte]($s%256));$writer.Write([byte]($s%256));$writer.Write([uint16]0)
    $writer.Write([uint16]1);$writer.Write([uint16]32);$writer.Write([int]$m.Length);$writer.Write([int]$offset)
    $offset+=$m.Length
    $g.Dispose();$img.Dispose();$m.Dispose();$box.Dispose();$pin.Dispose()
}
foreach($image in $images){$writer.Write([byte[]]$image)}
$writer.Close()
$flags=@('/nologo','/target:winexe','/platform:x64','/optimize+',"/win32icon:$icon",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll')
& $csc @flags "/out:$app\WayneConnect.exe" "/r:$app\Microsoft.Web.WebView2.Core.dll" "/r:$app\Microsoft.Web.WebView2.WinForms.dll" "$PSScriptRoot\WayneConnect.cs"
if($LASTEXITCODE){throw "App build failed"}
$portable="$build\Wayne-Connect-Portable.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($app,$portable)
& $csc @flags "/out:$dest\Wayne-Connect-Setup.exe" /r:Microsoft.CSharp.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/resource:$portable,payload" "$PSScriptRoot\Setup.cs"
if($LASTEXITCODE){throw "Setup build failed"}
Copy-Item $portable $dest -Force
Write-Output "Built in $dest"
