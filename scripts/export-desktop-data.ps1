# Exports data from the desktop app's SQL Server database (read-only) to JSON files.
#   prisma/data/medicines.json          medicine list (used by the seed)
#   prisma/data/private/*.json          patients and prescriptions (gitignored)
param(
  [string]$Server = 'localhost',
  [string]$Database = 'MMCH_Data',
  [string]$OutDir = (Join-Path $PSScriptRoot '..\prisma\data'),
  [switch]$MedicinesOnly
)
$ErrorActionPreference = 'Stop'
$OutDir = [IO.Path]::GetFullPath($OutDir)
$private = Join-Path $OutDir 'private'
New-Item -ItemType Directory -Force $OutDir | Out-Null

$conn = New-Object System.Data.SqlClient.SqlConnection "Server=$Server;Database=$Database;Integrated Security=True;TrustServerCertificate=True;Connect Timeout=15"
$conn.Open()

function Export-Query([string]$Sql, [string]$Path) {
  $cmd = $conn.CreateCommand(); $cmd.CommandText = $Sql
  $reader = $cmd.ExecuteReader()
  $rows = New-Object System.Collections.ArrayList
  while ($reader.Read()) {
    $row = [ordered]@{}
    for ($i = 0; $i -lt $reader.FieldCount; $i++) {
      $v = $reader.GetValue($i)
      if ($v -is [DBNull]) { $v = $null }
      elseif ($v -is [string]) { $v = $v.Trim(); if ($v -eq '') { $v = $null } }
      $row[$reader.GetName($i)] = $v
    }
    [void]$rows.Add([pscustomobject]$row)
  }
  $reader.Close()
  $json = if ($rows.Count) { ConvertTo-Json -InputObject $rows.ToArray() -Depth 3 -Compress } else { '[]' }
  [IO.File]::WriteAllText($Path, $json, (New-Object System.Text.UTF8Encoding $false))
  Write-Host ("{0,6} rows  {1}" -f $rows.Count, $Path)
}

try {
  Export-Query "SELECT itemcode AS itemCode, itemdesc AS itemDesc, itemabbrev AS itemAbbrev, itembrand AS brand, generic, unit, bigunit AS bigUnit FROM tblMedicine ORDER BY id" (Join-Path $OutDir 'medicines.json')
  if (-not $MedicinesOnly) {
    New-Item -ItemType Directory -Force $private | Out-Null
    Export-Query "SELECT id, lastname, firstname, middlename, CONVERT(varchar(10), birthdate, 23) AS birthdate, gender, address, contactnumber FROM tblPatient ORDER BY id" (Join-Path $private 'patients.json')
    Export-Query "SELECT id, patientcode, FullName AS fullname, Address AS address, gender, Age AS age, CONVERT(varchar(10), [Date], 23) AS date, nextcheckup FROM Prescription ORDER BY id" (Join-Path $private 'prescriptions.json')
    Export-Query "SELECT id, presid, ItemID AS itemcode, ItemDescription AS description, Generic AS generic, Units AS unit, BigUnits AS bigunit, Quantity AS quantity, SigQty AS sigqty, SigUnit AS sigunit, SigTimes AS sigtimes, SigDaily AS sigdaily, SigTimes2 AS sigtimes2, SigWeeks AS sigweeks, SigIndication AS sigindication, TimePerDay AS timeperday FROM Medication ORDER BY presid, id" (Join-Path $private 'medications.json')
  }
} finally { $conn.Close() }
