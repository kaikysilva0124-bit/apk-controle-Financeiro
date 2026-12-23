# Controle Financeiro para Android

Projeto independente que empacota a versão web do Controle Financeiro em um aplicativo Android. Os dados ficam no aparelho. Não inclua arquivos pessoais de backup JSON neste repositório.

## Publicar como projeto novo no GitHub

1. Instale e abra o GitHub Desktop; entre na sua conta.
2. No GitHub, crie um repositório novo chamado `Controle-Financeiro-Android-Novo`. Escolha público ou privado e deixe desmarcadas as opções para criar README e `.gitignore`.
3. No GitHub Desktop, escolha **File → Add local repository…** e selecione a pasta raiz deste projeto, a mesma que contém `settings.gradle`, `build.gradle`, `app` e `.github`.
4. Se o Desktop avisar que ainda não é um repositório Git, clique em **Create a repository** e mantenha a pasta selecionada.
5. Faça um commit com a mensagem `Versão inicial do aplicativo` e clique em **Publish repository**. Use o nome do repositório criado no passo 2.

## Baixar o APK

1. No GitHub, abra o repositório novo e clique em **Actions**.
2. Aguarde **Build Android APK** terminar com sucesso.
3. Abra a execução e, em **Artifacts**, baixe `controle-financeiro-apk`.
4. Extraia o ZIP e instale `app-debug.apk` no Android. Se necessário, permita a instalação pelo app usado para abrir o arquivo.

O APK gerado é de depuração para instalação e teste. O primeiro build pode levar alguns minutos. O workflow também pode ser iniciado em **Actions → Build Android APK → Run workflow**.
