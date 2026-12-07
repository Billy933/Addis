$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$previousDirectory = Get-Location
$setupVariables = @('HEX_SETUP_POSTGRES_PASSWORD', 'HEX_SETUP_ADMIN_EMAIL', 'SUPPORT_ADMIN_PASSWORD')
$previousValues = @{}
foreach ($name in $setupVariables) { $previousValues[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
function Read-PrivateValue([string]$Prompt) {
  $secureValue = Read-Host $Prompt -AsSecureString
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureValue)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
try {
  Set-Location -LiteralPath $projectRoot
  $env:HEX_SETUP_POSTGRES_PASSWORD = Read-PrivateValue 'PostgreSQL password you chose during installation (hidden)'
  $env:HEX_SETUP_ADMIN_EMAIL = Read-Host 'Email address for your local CMS admin account'
  $env:SUPPORT_ADMIN_PASSWORD = Read-PrivateValue 'Choose a CMS password: 14-128 characters, uppercase, lowercase, number and symbol (hidden)'
  & node (Join-Path $PSScriptRoot 'setup-cms-windows.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'CMS setup did not finish. Review the message above, then run this command again.' }
}
finally {
  foreach ($name in $setupVariables) { [Environment]::SetEnvironmentVariable($name, $previousValues[$name], 'Process') }
  Set-Location -LiteralPath $previousDirectory.Path
}
