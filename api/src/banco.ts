import pg from "pg";

// O pg lê sozinho as variáveis PGHOST, PGUSER, PGPASSWORD... do arquivo .env
export const banco = new pg.Pool();
