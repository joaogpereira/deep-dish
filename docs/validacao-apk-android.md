# Validação do APK Android — registro do primeiro build e execução

**Projeto:** Deep-Dish — Projeto Integrador 4
**Data:** 30/12/2026
**Responsável:** João Guilherme Costa Pereira
**Branch:** `main` (commit `3c66ab2`)
**Issue relacionada:** [#182](https://github.com/joaogpereira/deep-dish/issues/182)

## Por que este documento existe

O [registro de decisão mobile](registro-decisao-mobile-pi4.md) e a
[validação de instalação](validacao-readme-pi4.md) convergem no mesmo ponto em aberto: a estrutura
Android está no repositório, mas **nunca houve resultado registrado de um APK gerado e executado**.
Este arquivo fecha essa lacuna até onde o ambiente disponível permite, e diz com clareza o que
continua sem prova.

## Resultado

**O APK compila, instala, abre e se comunica com a API.** Validado em emulador.

| Verificação | Resultado |
|---|---|
| `npm run build:mobile` (Vite + `cap sync android`) | ✅ sem erros |
| `gradlew assembleDebug` | ✅ `BUILD SUCCESSFUL` |
| APK gerado | ✅ `app-debug.apk`, 6,1 MB |
| `VITE_API_URL` gravado no bundle | ✅ confirmado por busca no JS empacotado |
| Instalação (`adb install`) | ✅ `Success` |
| App abre e renderiza | ✅ tela de login, tipografia e cores corretas |
| Login real contra a API | ✅ autenticou e navegou para a área do cliente |
| Consulta ao backend após o login | ✅ estado da fila carregado |
| Erros de rede no WebView | ✅ nenhum (`net::ERR_*` ausente no logcat) |
| Fotos dos restaurantes (disco `public`) | ✅ carregaram no app |
| Navegação livre pelo app, por uma pessoa | ✅ incluindo **entrada na fila** |

**Ambiente:** emulador Pixel 2, Android 13 (API 33), x86_64. Backend em Docker na mesma máquina,
alcançado pelo IP da rede (`172.20.10.2`, hotspot).

A última linha da tabela é a que mais pesa: depois da verificação automatizada, uma pessoa usou o
app livremente e **entrou na fila de um restaurante pelo aparelho**. Isso exercita o caminho
completo — listagem, detalhe do restaurante, formulário de entrada na fila e a tela de posição —
sem roteiro, que é o teste que a verificação por script não substitui.

### Comportamento nativo confirmado na prática

A execução comprovou as diferenças entre app e navegador que o código já previa via
`Capacitor.isNativePlatform()`:

- O app abriu **direto no `/login`**, sem passar pela Landing page.
- A tela de login **não exibiu** o link "É restaurante? Acesse aqui" — o app é client-only por
  decisão, e o painel do restaurante continua no navegador.

## Os dois bloqueios que impediam a build

Ambos faziam a build falhar antes de produzir qualquer arquivo. Nenhum dos dois era óbvio pela
mensagem de erro, e é por isso que ficam registrados.

### 1. Caminho do projeto com caracteres não-ASCII

O repositório vive sob `C:\Users\...\Programação\...`, e `ç`/`ã` disparam uma recusa do Android
Gradle Plugin:

```
Your project path contains non-ASCII characters. This will most likely cause the
build to fail on Windows. Please move your project to a different directory.
```

**Resolvido** com `android.overridePathCheck=true` em
`deep-dish-frontend/android/gradle.properties`.

Vale registrar que **o aviso é historicamente motivado, não atual**: depois de desligar a
checagem, a tarefa `:app:processDebugResources` — que é exatamente o `aapt2`, o componente que
quebrava com acento no caminho — passou sem erro. A alternativa, mover o repositório para um
caminho sem acento, não foi necessária.

### 2. Capacitor 8 exige JDK 21

Com o JDK 17 (o que estava no PATH da máquina), a build morre em:

```
Execution failed for task ':capacitor-android:compileDebugJavaWithJavac'.
> error: invalid source release: 21
```

**Resolvido** apontando o Gradle para um JDK 21 via `JAVA_HOME` na invocação, sem alterar o PATH
da máquina nem o `gradle.properties` versionado.

O README foi corrigido: ele pedia JDK 17.

### 3. (Menor) `local.properties` ausente

O Gradle não encontra o Android SDK sem ele. O arquivo é gitignored e normalmente nasce quando o
Android Studio abre o projeto, o que nunca tinha acontecido aqui. Criado à mão.

## O que continua sem prova

Honestidade sobre o alcance deste teste:

- **Hardware físico.** Emulador prova a build, o empacotamento e a integração com a API. Não prova
  desempenho de rolagem, comportamento do teclado virtual sobre os formulários, nem o botão voltar
  físico. São justamente os **gatilhos 1 e 3** da decisão React Native em
  [`visao-produto.md`](visao-produto.md#51-react-native--em-aberto-não-descartado), que por isso
  **continuam não avaliados**.
- **Reverb/WebSocket no app.** O login e a consulta de fila usam HTTP. A atualização ao vivo pelo
  WebSocket dentro da WebView não foi exercitada neste teste.
- **Build de release.** Só o `assembleDebug` foi feito. O release **não funciona com a
  configuração atual**: o Android bloqueia tráfego em claro fora do debug, e o `usesCleartextTraffic`
  existe apenas no manifesto de debug. Um APK distribuível depende de backend com HTTPS — ou seja,
  de hospedagem.

## Como reproduzir

```bash
# 1. IP da máquina na rede atual (o valor fica GRAVADO no bundle)
cd deep-dish-frontend
cp .env.mobile.example .env.mobile.local   # e edite com o seu IP

# 2. Backend de pé e alcançável por esse IP
docker compose up -d

# 3. Build web + sync para o projeto Android
npm run build:mobile

# 4. APK (JAVA_HOME só se o seu java padrão não for 21)
cd android
JAVA_HOME=/caminho/do/jdk-21 ./gradlew assembleDebug

# 5. Instalar — emulador já em execução, ou aparelho com depuração USB
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

O APK só funciona na rede cujo IP foi gravado nele. Trocar de rede exige refazer os passos 1, 3 e 4.
