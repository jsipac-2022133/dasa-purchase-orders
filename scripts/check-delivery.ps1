# Ejecutar desde la raiz del proyecto: powershell -ExecutionPolicy Bypass -File .\scripts\check-delivery.ps1
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root
Write-Host '=== DASA: verificacion previa a entrega ==='
$required = @(
  'README.md', 'docs/database-er.md', 'prisma/schema.prisma',
  'src/app/dashboard/reports/page.tsx',
  'src/app/dashboard/my-reports/page.tsx',
  'src/app/api/reports/pdf/route.ts',
  'src/app/dashboard/approvals/actions.ts',
  'src/app/dashboard/orders/lifecycle-actions.ts'
)
$missing = @($required | Where-Object { -not (Test-Path -LiteralPath $_) })
foreach ($file in $required) {
  if (Test-Path -LiteralPath $file) { Write-Host "OK: $file" }
  else { Write-Host "FALTA: $file" }
}
Write-Host "`n=== Archivos de Git pendientes ==="
git status --short
Write-Host "`n=== Ultimo commit ==="
git log -1 --oneline
Write-Host "`n=== Comprobar .env ignorado ==="
git check-ignore .env
Write-Host "`n=== Comprobar archivos sensibles rastreados ==="
$trackedSecrets = @(git ls-files | Where-Object { $_ -match '(^|/|\\)\.env($|\.)' -and $_ -notmatch '\.example$' })
if ($trackedSecrets.Count -gt 0) { Write-Warning ('Revisar archivos sensibles rastreados: ' + ($trackedSecrets -join ', ')) }
else { Write-Host 'No se detectaron archivos .env rastreados.' }
if ($missing.Count -gt 0) { Write-Error 'Faltan archivos obligatorios; revisar antes de entregar.'; exit 1 }
Write-Host "`nEjecuta ahora: npm run build"
Write-Host 'Despues comprueba manualmente Vercel Ready y la matriz de docs/QA-ENTREGA.md.'
