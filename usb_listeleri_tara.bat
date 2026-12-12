@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo OrsayIPTV - USB / lists klasorundeki .m3u dosyalari taraniyor...

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$base = Get-Location; $lists = Join-Path $base 'lists'; " ^
  "if (-not (Test-Path $lists)) { New-Item -ItemType Directory -Force -Path $lists | Out-Null }; " ^
  "$rootM3u = Get-ChildItem -Path $base -File | Where-Object { $_.Extension -match '^\.(m3u|m3u8)$' }; " ^
  "foreach ($f in $rootM3u) { Copy-Item $f.FullName (Join-Path $lists $f.Name) -Force; Write-Host ('Kopyalandi -> lists/' + $f.Name) }; " ^
  "$files = Get-ChildItem -Path $lists -File | Where-Object { $_.Extension -match '^\.(m3u|m3u8)$' } | Sort-Object Name; " ^
  "$out = New-Object System.Collections.Generic.List[string]; " ^
  "$out.Add('# OrsayIPTV Otomatik Taranan M3U Listeleri (usb_listeleri_tara.bat)'); " ^
  "foreach ($f in $files) { " ^
  "  $lbl = [System.IO.Path]::GetFileNameWithoutExtension($f.Name) -replace '[_-]+',' '; " ^
  "  if ($lbl.Length -gt 18) { $lbl = $lbl.Substring(0,18) }; " ^
  "  $out.Add($lbl + '|' + $f.Name); " ^
  "}; " ^
  "$out.Add('Kick + Twitch|http://tr-tv.merihfiliz.workers.dev/tr-tv.m3u'); " ^
  "[System.IO.File]::WriteAllLines((Join-Path $lists 'crclist.txt'), $out, (New-Object System.Text.UTF8Encoding($false))); " ^
  "Write-Host ('Tamam! Toplam ' + $files.Count + ' adet .m3u dosyasi crclist.txt icine eklendi.')"

pause
