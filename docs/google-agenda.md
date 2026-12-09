# Conexão com Google Agenda

O SOMACS pode ler os próximos 30 dias e criar eventos no calendário principal da conta Google escolhida. A integração é independente da conta demonstrativa do paciente.

## Configurar uma vez no Google Cloud

1. Acesse [Credenciais no Google Cloud Console](https://console.cloud.google.com/apis/credentials) na conta que usará no SOMACS e crie ou escolha um projeto.
2. Ative a **Google Calendar API** no projeto.
3. Em **Google Auth Platform**, configure o nome do app e a tela de consentimento. Para uso pessoal durante testes, mantenha o app em teste e adicione a sua conta Google como usuária de teste.
4. Em **Clients**, crie uma credencial OAuth do tipo **Web application**.
5. Em **Authorized JavaScript origins**, inclua `http://localhost` e `http://localhost:5175`.
6. Copie o **Client ID** que termina com `.apps.googleusercontent.com`. Não use nem compartilhe o client secret no frontend.

## Ativar no SOMACS

1. Dentro de `somacs-app`, copie `.env.example` para `.env.local`.
2. Edite `.env.local` e preencha:

   ```env
   VITE_GOOGLE_CLIENT_ID=seu-client-id.apps.googleusercontent.com
   ```

3. Salve o arquivo e reinicie o servidor (`npm run dev`). O Vite usa `http://localhost:5175`.
4. No SOMACS, abra **Agenda** e escolha **Conectar Google Agenda**. O Google mostrará a tela de autorização. Conceda o acesso para leitura e criação de eventos.

O `.env.local` é ignorado pelo Git. O Client ID identifica a aplicação e é público; o client secret não deve ser colocado no app.

## Como funciona e limites

- A integração solicita o escopo `calendar.events`, necessário para ler e criar eventos. Usa somente a agenda principal; não lista outras agendas.
- A lista é atualizada sob demanda e cobre os próximos 30 dias. Alterações feitas no Google aparecem ao atualizar a página da agenda.
- O botão de novo evento envia título, data, horários e, se preenchidas, observações ao Google. O SOMACS não envia convites por e-mail.
- Títulos e observações ficam no Google. Evite inserir diagnósticos ou outros dados clínicos sensíveis.
- O token de acesso fica apenas na memória da página, não em `localStorage`. Depois de recarregar, conecte novamente. O token é renovado por ação da usuária porque o app não tem servidor para guardar credenciais de longa duração.
- Desconectar limpa o token da memória do SOMACS. Para revogar a permissão no Google, remova o acesso do SOMACS nas configurações da Conta Google.
- No teste local, use `localhost` no computador. O endereço IP da rede usado para prévia no celular não é um domínio OAuth válido; para autorizar no celular será necessário um endereço HTTPS configurado no Google Cloud.
- A autorização Google feita para o ChatGPT é independente. O SOMACS não recebe nem reutiliza o token dessa conexão; ele usa o Client ID OAuth do próprio app.

## Verificar

```bash
npm run build
```

Os documentos oficiais explicam a criação do Client ID para Web, o token OAuth de navegador e os escopos de listagem/criação: [configurar o Client ID](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [modelo de token](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [listar eventos](https://developers.google.com/calendar/api/v3/reference/events/list) e [criar eventos](https://developers.google.com/calendar/api/guides/create-events).
