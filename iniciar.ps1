<#
  Liga tudo para testar o Home In Work no celular (Expo Go) com UM comando:
    1. atualiza o banco da API (alembic upgrade head) - sem isso o login dá erro 500;
    2. abre a API numa janela própria, ouvindo a rede de casa (--host 0.0.0.0);
    3. espera a API responder;
    4. descobre o IP deste computador e inicia o Expo apontando para ele.

  Como rodar (na pasta do app):
    npm run iniciar
  ou
    powershell -ExecutionPolicy Bypass -File .\iniciar.ps1

  O "-ExecutionPolicy Bypass" vale só para esta execução: o Windows bloqueia
  scripts .ps1 por padrão, e assim não é preciso mudar nada no sistema.

  Opções:
    -Api "C:\outra\pasta"   onde está a API (padrão: a pasta de sempre)
    -Porta 8001             outra porta para a API (padrão: 8000)
    -SemExpo                liga só a API
#>
param(
    [string]$Api = "C:\Users\anton\OneDrive\Documentos\api-servicos-autonomos",
    [int]$Porta = 8000,
    [switch]$SemExpo
)

$ErrorActionPreference = "Stop"
$App = $PSScriptRoot
$Python = Join-Path $Api ".venv\Scripts\python.exe"

function Escrever($texto, $cor = "Cyan") { Write-Host "`n>> $texto" -ForegroundColor $cor }

if (-not (Test-Path $Python)) {
    Escrever "Não achei o Python da API em $Python" "Red"
    Escrever "Confira a pasta da API ou crie o ambiente: python -m venv .venv e pip install -r requirements.txt" "Red"
    exit 1
}

function ApiRespondendo {
    try {
        Invoke-WebRequest "http://127.0.0.1:$Porta/privacidade" -UseBasicParsing -TimeoutSec 2 | Out-Null
        return $true
    } catch { return $false }
}

# ---------- 1 e 2: a API ----------
if (ApiRespondendo) {
    Escrever "A API já está rodando na porta $Porta. Vou usar essa."
} else {
    Escrever "Atualizando o banco da API (alembic upgrade head)..."
    Push-Location $Api
    try {
        & $Python -m alembic upgrade head
        if ($LASTEXITCODE -ne 0) { throw "o alembic falhou (veja a mensagem acima)" }
    } finally { Pop-Location }

    Escrever "Abrindo a API numa janela nova (deixe ela aberta enquanto testa)..."
    # Janela própria: os avisos e os e-mails de teste da API aparecem lá,
    # e os do Expo continuam aqui, sem misturar
    $comando = "Set-Location '$Api'; `$host.UI.RawUI.WindowTitle = 'API Home In Work (porta $Porta)'; " +
               "& '$Python' -m uvicorn app.main:app --reload --reload-dir app --host 0.0.0.0 --port $Porta"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", $comando | Out-Null

    # ---------- 3: espera a API responder (até 40 segundos) ----------
    $pronta = $false
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep -Seconds 1
        if (ApiRespondendo) { $pronta = $true; break }
    }
    if (-not $pronta) {
        Escrever "A API não respondeu em 40 segundos. Olhe a janela da API para ver o erro." "Red"
        exit 1
    }
    Escrever "API no ar!" "Green"
}

if ($SemExpo) { exit 0 }

# ---------- 4: o IP do computador na rede de casa ----------
# A placa de rede "de verdade" é a que tem saída para a internet (gateway)
$ip = Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq "Up" } |
    ForEach-Object { $_.IPv4Address.IPAddress } |
    Select-Object -First 1

if ($ip) {
    # Variável só deste terminal: o Expo coloca no app o endereço certo mesmo
    # que o roteador tenha dado outro IP ao computador
    $env:EXPO_PUBLIC_API_URL = "http://${ip}:$Porta"
    Escrever "O app vai usar a API em $env:EXPO_PUBLIC_API_URL"
} else {
    Escrever "Não descobri o IP deste computador; o app usa o endereço padrão do config.js." "Yellow"
}

Escrever "Iniciando o Expo. Leia o QR code com a câmera do iPhone (celular no mesmo Wi-Fi)."
Set-Location $App
npx expo start --clear
