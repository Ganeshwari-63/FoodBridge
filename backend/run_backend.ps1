$ErrorActionPreference = 'Stop'

# Always run from the backend folder, regardless of the PowerShell starting location.
Set-Location -LiteralPath $PSScriptRoot

$python = Join-Path $PSScriptRoot '.venv-foodbridge\Scripts\python.exe'
$requirements = Join-Path $PSScriptRoot 'requirements.txt'

if (-not (Test-Path -LiteralPath $requirements)) {
    throw "requirements.txt was not found in $PSScriptRoot"
}

if (-not (Test-Path -LiteralPath $python)) {
    Write-Host 'Creating the FoodBridge backend Python environment...'
    & py -m venv (Join-Path $PSScriptRoot '.venv-foodbridge')
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the Python environment.' }
}

Write-Host 'Installing/checking backend packages...'
& $python -m pip install -r $requirements
if ($LASTEXITCODE -ne 0) { throw 'Package installation failed. Check the pip error above and try again.' }

Write-Host 'Starting FoodBridge API at http://localhost:8000 ...'
& $python -m uvicorn app.main:app --reload --port 8000
