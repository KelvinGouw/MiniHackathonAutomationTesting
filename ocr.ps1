param([string]$Folder, [int]$Scale = 2, [string]$Files = '')
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime, System.Drawing
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
$engine = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]::TryCreateFromUserProfileLanguages()
if (!$engine) { throw 'Install Windows English OCR language pack.' }

$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and
    $_.GetGenericArguments().Count -eq 1
} | Select-Object -First 1
function Wait-WinRT($operation, $type) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    $task.GetAwaiter().GetResult()
}

function Read-Invoice($file) {
    $src = [Drawing.Image]::FromFile($file.FullName)
    $bmp = [Drawing.Bitmap]::new($src, ($src.Width * $Scale), ($src.Height * $Scale))
    $memory = [IO.MemoryStream]::new()
    try {
        $bmp.Save($memory, [Drawing.Imaging.ImageFormat]::Png)
        $memory.Position = 0
        $stream = [IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($memory)
        $decoder = Wait-WinRT ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $pixels = Wait-WinRT ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        $result = Wait-WinRT ($engine.RecognizeAsync($pixels)) ([Windows.Media.Ocr.OcrResult])
        $result.Lines | ForEach-Object { $_.Text }
    } finally {
        if ($pixels) { $pixels.Dispose() }
        $memory.Dispose()
        $bmp.Dispose()
        $src.Dispose()
    }
}
$data = @{}
foreach ($file in Get-ChildItem -LiteralPath $Folder -Filter '*.jpg') {
    if ($Files -and $file.Name -notin ($Files -split ',')) { continue }
    $data[$file.Name] = @(Read-Invoice $file)
}
ConvertTo-Json -InputObject $data -Compress
