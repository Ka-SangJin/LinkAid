import app from './app.mjs'

const PORT = 3001

app.listen(PORT, '127.0.0.1', () => {
  console.log(`LinkAid API: http://localhost:${PORT}`)
})