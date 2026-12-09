import { app } from "./app.ts";

// 127.0.0.1: só responde para este computador
app.listen(3001, "127.0.0.1", (erro) => {
  if (erro) throw erro;
  console.log("API em http://127.0.0.1:3001");
});
