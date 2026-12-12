// Startup file for Plesk's Node.js extension (Phusion Passenger).
// Plesk -> Node.js -> "Application Startup File" = server.js
// Requires `npm run build` to have been run first.
const { createServer } = require("node:http");
const next = require("next");

const port = parseInt(process.env.PORT || "3000", 10);
const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`Apna Dukaan ready on port ${port}`);
  });
});
