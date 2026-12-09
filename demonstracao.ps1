<#
  DEMONSTRAÇÃO do Home In Work FORA DE CASA (4G ou outro Wi-Fi), sem pagar nada.

  O que ele faz:
    1. prepara um banco SEPARADO de demonstração (pasta "demonstracao" da API), com
       profissionais fictícios e duas contas para você entrar. Nada do seu banco de
       testes é usado, e ninguém precisa cadastrar dados reais;
    2. liga uma API só para a demonstração (porta 8002, pagamento simulado);
    3. abre um túnel da Cloudflare: a API ganha um endereço https na internet;
    4. inicia o Expo em modo túnel: o Expo Go abre o app de qualquer lugar.

  Enquanto estiver mostrando, o computador precisa ficar LIGADO e na internet.
  Para encerrar: Ctrl+C nesta janela (o túnel da API fecha junto) e feche a
  janela da API de demonstração.

  Como rodar: dois cliques em "Demonstração Home In Work.bat", ou
    powershell -ExecutionPolicy Bypass -File .\demonstracao.ps1
  Opções:
    -Recomecar    apaga a demonstração e cria de novo (volta tudo ao começo)
    -SemExpo      liga só a API e o túnel (para testar)
#>
param(
    [string]$Api = "C:\Users\anton\OneDrive\Documentos\api-servicos-autonomos",
    [int]$Porta = 8002,
    [switch]$Recomecar,
    [switch]$SemExpo
)

$ErrorActionPreference = "Stop"
$App = $PSScriptRoot
$Python = Join-Path $Api ".venv\Scripts\python.exe"
$Pasta = Join-Path $Api "demonstracao"
$Cloudflared = Join-Path $App "ferramentas\cloudflared.exe"
$LogTunel = Join-Path $Pasta "tunel.log"
$PidTunel = Join-Path $Pasta "tunel.pid"

function Escrever($texto, $cor = "Cyan") { Write-Host "`n>> $texto" -ForegroundColor $cor }

foreach ($arquivo in @($Python, $Cloudflared)) {
    if (-not (Test-Path $arquivo)) { Escrever "Não achei $arquivo" "Red"; exit 1 }
}

function ApiRespondendo {
    try {
        Invoke-WebRequest "http://127.0.0.1:$Porta/saude" -UseBasicParsing -TimeoutSec 2 | Out-Null
        return $true
    } catch { return $false }
}

# Um túnel esquecido de uma demonstração anterior: fecha antes de abrir outro
if (Test-Path $PidTunel) {
    Stop-Process -Id ([int](Get-Content $PidTunel)) -Force -ErrorAction SilentlyContinue
    Remove-Item $PidTunel -Force
}

# ---------- 1: o banco de demonstração ----------
if ($Recomecar -and (ApiRespondendo)) {
    Escrever "Feche a janela da API de demonstração antes de usar -Recomecar." "Red"; exit 1
}
if ($Recomecar -and (Test-Path $Pasta)) {
    Escrever "Apagando a demonstração anterior..."
    Remove-Item $Pasta -Recurse -Force
}
New-Item -ItemType Directory -Force $Pasta | Out-Null
$env:DATABASE_URL = "sqlite:///" + ((Join-Path $Pasta "demonstracao.db") -replace "\\", "/")
$env:PYTHONPATH = $Api

if (ApiRespondendo) {
    Escrever "A API de demonstração já está ligada (porta $Porta). Vou usar essa."
} else {
    Escrever "Preparando o banco de demonstração..."
    Push-Location $Api
    try {
        & $Python -m alembic upgrade head
        if ($LASTEXITCODE -ne 0) { throw "o alembic falhou (veja acima)" }
    } finally { Pop-Location }
    Push-Location $Pasta
    try {
        & $Python -m app.demonstracao
        if ($LASTEXITCODE -ne 0) { throw "não deu para criar os dados de demonstração (veja acima)" }
    } finally { Pop-Location }

    # ---------- 2: a API de demonstração ----------
    # 127.0.0.1: só o túnel (neste computador) fala com ela; ninguém da rede chega direto
    Escrever "Abrindo a API de demonstração numa janela nova..."
    $comando = "Set-Location '$Pasta'; `$host.UI.RawUI.WindowTitle = 'API de DEMONSTRAÇÃO (porta $Porta)'; " +
               "`$env:DATABASE_URL = '$env:DATABASE_URL'; `$env:PYTHONPATH = '$Api'; " +
               "& '$Python' -m uvicorn app.main:app --host 127.0.0.1 --port $Porta"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", $comando | Out-Null
    $pronta = $false
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep -Seconds 1
        if (ApiRespondendo) { $pronta = $true; break }
    }
    if (-not $pronta) { Escrever "A API de demonstração não respondeu. Veja a janela dela." "Red"; exit 1 }
}

# ---------- 3: o túnel da Cloudflare ----------
Escrever "Abrindo o túnel da API na internet (Cloudflare)..."
Remove-Item $LogTunel -ErrorAction SilentlyContinue
$tunel = Start-Process $Cloudflared -ArgumentList "tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:$Porta" `
    -RedirectStandardError $LogTunel -RedirectStandardOutput "$LogTunel.saida" -WindowStyle Hidden -PassThru
$tunel.Id | Set-Content $PidTunel

$endereco = $null
for ($i = 0; $i -lt 60 -and -not $endereco; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $LogTunel) {
        $achado = Select-String -Path $LogTunel -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" | Select-Object -First 1
        if ($achado) { $endereco = $achado.Matches[0].Value }
    }
}
if (-not $endereco) { Escrever "O túnel não abriu. Veja $LogTunel" "Red"; exit 1 }

# O endereço novo leva alguns segundos para funcionar na internet
$noAr = $false
for ($i = 0; $i -lt 40 -and -not $noAr; $i++) {
    try { Invoke-WebRequest "$endereco/saude" -UseBasicParsing -TimeoutSec 5 | Out-Null; $noAr = $true }
    catch { Start-Sleep -Seconds 2 }
}
if (-not $noAr) { Escrever "O túnel abriu ($endereco) mas ainda não responde. Tente de novo em 1 minuto." "Yellow" }
else { Escrever "API de demonstração na internet: $endereco" "Green" }

Write-Host ""
Get-Content -Encoding UTF8 (Join-Path $Pasta "senhas-da-demonstracao.txt") | ForEach-Object { Write-Host "   $_" -ForegroundColor Yellow }

if ($SemExpo) { exit 0 }

# ---------- 4: o app, pelo túnel do Expo ----------
try {
    $env:EXPO_PUBLIC_API_URL = $endereco
    Escrever "Iniciando o Expo em modo túnel. Leia o QR code com a câmera do iPhone (funciona fora de casa)."
    Set-Location $App
    npx expo start --tunnel --clear
} finally {
    # Ctrl+C: fecha o túnel da API junto
    Stop-Process -Id $tunel.Id -Force -ErrorAction SilentlyContinue
    Remove-Item $PidTunel -ErrorAction SilentlyContinue
    Escrever "Túnel fechado. Feche também a janela da API de demonstração." "Yellow"
}
