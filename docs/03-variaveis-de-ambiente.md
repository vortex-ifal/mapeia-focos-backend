# Variáveis de Ambiente

Referência das variáveis de ambiente utilizadas pela aplicação e pelo Docker Compose, com base em [`.env.example`](../.env.example).

---

## Aplicação e Logs

| Variável | Obrig. | Exemplo | Para que serve |
| :--- | :--- | :--- | :--- |
| `PORT` | Não | `8000` | Porta HTTP onde a API NestJS escuta (padrão: `8000`) |
| `API_MODE` | Não | `dev` | Modo de execução (`dev` ou `prod`). Em `prod`, desabilita o Swagger (`/api/docs`) e ativa logs em JSON (padrão: `dev`) |
| `LOG_LEVEL` | Não | `INFO` | Nível mínimo dos logs da aplicação: `ERROR`, `WARN`, `INFO` ou `DEBUG` (padrão: `INFO`) |

---

## Banco de Dados (PostgreSQL)

| Variável | Obrig. | Exemplo | Para que serve |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Sim | `postgresql://mapeia_focos:12345678@localhost:5432/mapeia_focos` | String de conexão do PostgreSQL usada pela API (Drizzle) e pelas migrações (`drizzle-kit`) |
| `POSTGRES_USER` | Sim* | `mapeia_focos` | Usuário do banco criado e usado pelo container no `docker-compose.yml` |
| `POSTGRES_PASSWORD` | Sim* | `12345678` | Senha do usuário do banco no `docker-compose.yml` |
| `POSTGRES_DB` | Sim* | `mapeia_focos` | Nome do banco de dados inicializado no `docker-compose.yml` |
| `POSTGRES_PORT` | Sim* | `5432` | Porta exposta no host para o container PostgreSQL no `docker-compose.yml` |

*\* Obrigatória ao subir o banco via `docker-compose.yml`.*

---

## Autenticação e Criptografia

| Variável | Obrig. | Exemplo | Para que serve |
| :--- | :--- | :--- | :--- |
| `JWT_SECRET` | Sim | `super_secret_jwt_key_example` | Chave secreta usada para assinar e validar tokens JWT |
| `JWT_EXPIRES_IN` | Não | `1d` | Tempo de expiração dos tokens JWT emitidos no login (padrão: `1d`) |
| `CPF_HASH_SECRET` | Não | `super_secret_cpf_hmac_key_example` | Segredo HMAC-SHA256 para hash determinístico de CPF (se omitido, usa `JWT_SECRET` ou fallback interno) |

---

## Armazenamento (Cloudflare R2)

| Variável | Obrig. | Exemplo | Para que serve |
| :--- | :--- | :--- | :--- |
| `R2_ACCOUNT_ID` | Sim | `your_account_id` | ID da conta Cloudflare usado para montar o endpoint S3 do R2 |
| `R2_ACCESS_KEY_ID` | Sim | `your_access_key` | Chave de acesso da API S3 do bucket R2 |
| `R2_SECRET_ACCESS_KEY` | Sim | `your_secret_key` | Chave secreta da API S3 do bucket R2 |
| `R2_BUCKET_NAME` | Sim | `mapeia-focos-media` | Nome do bucket R2 onde as mídias das ocorrências são armazenadas |
