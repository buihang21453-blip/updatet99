export default async function handler(req, res) {
  return res.status(200).json({
    ok: true,
    service: "T99 PES 2021 Update Server"
  });
}
