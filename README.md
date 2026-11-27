# Academia Morse — Web & Android APK

Aplicativo didático e interativo para aprender Código Morse: história, método de início, raciocínio lógico (frequência, proporções `1:3:1:3:7` e árvore binária) e estúdio de escrita/decodificação com áudio em tempo real.

## Como gerar o `.apk` automaticamente (GitHub Actions)

1. Crie um repositório no GitHub e envie os arquivos desta pasta para a branch `main` (ou `master`).
2. No GitHub, abra a aba **Actions** → selecione o workflow **Build Android APK** (ele roda automaticamente no `push`, ou você pode clicar em **Run workflow**).
3. Ao finalizar, baixe o artifact **`academia-morse-debug-apk`** (`app-debug.apk`), transfira para o celular Android e instale.

> Sempre que você editar `index.html`, `styles.css` ou arquivos em `js/`, o workflow copia os arquivos atualizados automaticamente para `android/app/src/main/assets/www/` antes de compilar o APK.

## Como compilar localmente (opcional)

Se você instalar o **Android Studio** ou o **Android SDK + Java 17 + Gradle 8.10.2**:

- Pelo **Android Studio**: abra a pasta `android/` e clique em **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
- Pela linha de comando dentro de `android/`:
  ```bash
  gradle assembleDebug
  ```
  O APK será gerado em `android/app/build/outputs/apk/debug/app-debug.apk`.
