param([string]$Path)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$book = [IO.Compression.ZipFile]::OpenRead($Path)

function Read-WorkbookXml($name) {
    $reader = [IO.StreamReader]::new($book.GetEntry($name).Open())
    try { [xml]$reader.ReadToEnd() } finally { $reader.Dispose() }
}

try {
    # File resmi menyimpan ketujuh kolom sebagai teks.
    $strings = (Read-WorkbookXml 'xl/sharedStrings.xml').sst.si
    $sheet = Read-WorkbookXml 'xl/worksheets/sheet1.xml'
    $data = foreach ($row in $sheet.worksheet.sheetData.row) {
        $values = [ordered]@{}
        foreach ($cell in $row.c) {
            $column = $cell.r -replace '[0-9]', ''
            if ($cell.t -ne 's') { throw "Gunakan XLSX asli. Tipe sel $($cell.r) berubah." }
            $values[$column] = $strings[[int]$cell.v].InnerText
        }
        if ($row.r -eq '1') { $headers = $values; continue }
        $record = [ordered]@{}
        foreach ($key in $headers.Keys) { $record[$headers[$key]] = $values[$key] }
        [pscustomobject]$record
    }
    ConvertTo-Json -InputObject @($data) -Compress
} finally { $book.Dispose() }
