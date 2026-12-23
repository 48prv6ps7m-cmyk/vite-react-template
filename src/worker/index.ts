import { renderPublicPage, renderClientPage, renderAdminPage } from "./pages";

const GROQ_URL = ["https:/", "https://groq.com", "openai", "v1", "chat", "completions"].join("/");
const BREVO_URL = ["https:/", "https://brevo.com", "v3", "smtp", "email"].join("/");


export default {
  async fetch(request: Request, env: any) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Admin API
    if (path === "/api/admin" && request.method === "POST") {
      const data: any = await request.json();
      if (!env.ADMIN_PASS || data.password !== env.ADMIN_PASS) {
        return Response.json({ error: "Invalid Admin Password" }, { status: 401 });
      }

      if (data.action === "create_client") {
        const pin = String(Math.floor(1000 + Math.random() * 9000));
        await env.DB.put("CLIENT_" + pin, JSON.stringify({ pin, company: data.company, plan: data.plan, alias_email: "", claims: [] }));
        const list = JSON.parse((await env.DB.get("CLIENT_INDEX")) || "[]");
        list.push({ pin, company: data.company, plan: data.plan });
        await env.DB.put("CLIENT_INDEX", JSON.stringify(list));
        return Response.json({ ok: true, pin });
      }

      if (data.action === "draft_claim") {
        const taskId = String(Math.floor(100 + Math.random() * 900));
        const prompt = `Draft a polite, firm Accounts Payable credit recovery email. Use placeholders [CLIENT], [VENDOR], Invoice #${data.invoice}, Amount $${data.amount}, Issue: ${data.reason}. Ask for credit memo confirmation within 5 business days and note our attached Letter of Authorization. Output ONLY the email body.`;
        let draft = `Dear Accounts Receivable Team,\n\nWe are writing on behalf of [CLIENT] regarding Invoice #${data.invoice} for $${data.amount} (${data.reason}). Please confirm the credit memo within 5 business days. Our signed Letter of Authorization is attached.\n\nBest regards,\nAP Recovery Team`;

        if (env.GROQ_API_KEY) {
          const aiRes = await fetch(GROQ_URL, {
            method: "POST",
            headers: { "Authorization": `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: prompt }], temperature: 0.2 })
          });
          const aiJson: any = await aiRes.json();
          if (aiJson.choices?.[0]?.message?.content) draft = aiJson.choices[0].message.content;
        }

        const unmaskedBody = draft.replaceAll("[CLIENT]", data.company).replaceAll("[VENDOR]", data.vendor);
        const task = { taskId, pin: data.pin, company: data.company, vendor: data.vendor, vendorEmail: data.vendorEmail, amount: parseFloat(data.amount) || 0, body: unmaskedBody, status: "PENDING_APPROVAL" };
        await env.DB.put("TASK_" + taskId, JSON.stringify(task));
        const queue = JSON.parse((await env.DB.get("HITL_INDEX")) || "[]");
        queue.push(taskId);
        await env.DB.put("HITL_INDEX", JSON.stringify(queue));

        // Send VIP Lock-Screen HITL Alert to your iPhone via Brevo
        if (env.BREVO_API_KEY && env.SENDER_EMAIL && env.ALERT_EMAIL) {
          await fetch(BREVO_URL, {
            method: "POST",
            headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: { name: "VendorCredit HITL", email: env.SENDER_EMAIL },
              to: [{ email: env.ALERT_EMAIL }],
              subject: `[ACTION REQUIRED] HITL #${taskId}: ${data.company} -> ${data.vendor} ($${data.amount})`,
              textContent: `New Supplier Claim ready for your approval:\n\nClient: ${data.company}\nSupplier: ${data.vendor}\nAmount: $${data.amount}\n\nDrafted Email:\n${unmaskedBody}\n\nTap here to approve & send in 1 click:\n${url.origin}/admin`
            })
          });
        }
        return Response.json({ ok: true, task });
      }

      if (data.action === "approve_task") {
        return Response.json(await approveAndSendTask(data.taskId, env));
      }

      if (data.action === "load") {
        const clients = JSON.parse((await env.DB.get("CLIENT_INDEX")) || "[]");
        const qIds = JSON.parse((await env.DB.get("HITL_INDEX")) || "[]");
        const tasks = [];
        for (const id of qIds) {
          const t = await env.DB.get("TASK_" + id);
          if (t) tasks.push(JSON.parse(t));
        }
        return Response.json({ ok: true, clients, tasks });
      }
    }

    // 2. Client Portal API
    if (path === "/api/client" && request.method === "POST") {
      const data: any = await request.json();
      const raw = await env.DB.get("CLIENT_" + data.pin);
      if (!raw) return Response.json({ error: "Invalid Client PIN" }, { status: 401 });
      const client = JSON.parse(raw);
      if (data.action === "save_alias") {
        client.alias_email = data.alias_email;
        await env.DB.put("CLIENT_" + data.pin, JSON.stringify(client));
      }
      return Response.json({ ok: true, client });
    }

    // 3. Serve Dashboards
    if (path === "/admin") return new Response(renderAdminPage(), { headers: { "Content-Type": "text/html" } });
    if (path === "/client") return new Response(renderClientPage(), { headers: { "Content-Type": "text/html" } });
    return new Response(renderPublicPage(), { headers: { "Content-Type": "text/html" } });
  }
};

async function approveAndSendTask(taskId: string, env: any) {
  const raw = await env.DB.get("TASK_" + taskId);
  if (!raw) return { error: "Task not found" };
  const task = JSON.parse(raw);

  if (env.BREVO_API_KEY && env.SENDER_EMAIL) {
    await fetch(BREVO_URL, {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: `${task.company} AP Audit`, email: env.SENDER_EMAIL },
        to: [{ email: task.vendorEmail }],
        subject: `Accounts Payable Credit Reconciliation - ${task.company}`,
        textContent: task.body
      })
    });
  }

  task.status = "SENT";
  await env.DB.put("TASK_" + taskId, JSON.stringify(task));

  const cRaw = await env.DB.get("CLIENT_" + task.pin);
  if (cRaw) {
    const client = JSON.parse(cRaw);
    client.claims.push({ vendor: task.vendor, amount: task.amount, status: "Claim Sent" });
    await env.DB.put("CLIENT_" + task.pin, JSON.stringify(client));
  }
  return { ok: true, task };
}

