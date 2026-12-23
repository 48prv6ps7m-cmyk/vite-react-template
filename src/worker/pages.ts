const CSS = `
  body { background:#020617; color:#f8fafc; font-family:-apple-system,sans-serif; padding:20px; margin:0; }
  .wrap { max-width:800px; margin:0 auto; }
  .card { background:#0f172a; border:1px solid #1e293b; border-radius:14px; padding:20px; margin-top:16px; }
  input, select { width:100%; padding:11px; border-radius:8px; border:1px solid #334155; background:#020617; color:#fff; margin:6px 0 12px; box-sizing:border-box; }
  .btn { background:#10b981; color:#020617; font-weight:700; padding:11px 18px; border-radius:8px; border:none; cursor:pointer; text-decoration:none; display:inline-block; }
  pre { white-space:pre-wrap; background:#020617; padding:12px; border-radius:8px; border:1px solid #1e293b; font-size:13px; color:#cbd5e1; }
`;

export function renderPublicPage() {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VendorCredit AI</title><style>${CSS}</style></head>
<body>
  <div class="wrap">
    <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:16px;border-bottom:1px solid #1e293b">
      <strong style="color:#34d399;font-size:20px">VendorCreditAI</strong>
      <div>
        <a href="/client" style="color:#34d399;font-size:13px;margin-right:16px;text-decoration:none">Client Login</a>
        <a href="/admin" style="color:#64748b;font-size:13px;text-decoration:none">Admin</a>
      </div>
    </div>
    <div style="text-align:center;padding:40px 0">
      <h1>Recover <span style="color:#34d399">$10,000+</span> in Unapplied Supplier Credits</h1>
      <p style="color:#94a3b8">100% Local Browser CSV Audit • Zero Data Uploaded • Zero-Call Recovery</p>
      <div class="card">
        <p style="margin-bottom:16px">Log in to your Client Portal or open the Admin Command Center.</p>
        <a href="/client" class="btn">Open Client Portal</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function renderClientPage() {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Client Portal</title><style>${CSS}</style></head>
<body>
  <div class="wrap">
    <h2 style="color:#34d399">VendorCredit AI — Client Portal</h2>
    <div id="loginBox" class="card">
      <label>Enter 4-Digit Access PIN</label>
      <input id="pinInput" placeholder="e.g. 4821">
      <button class="btn" onclick="login()">Unlock Portal</button>
    </div>
    <div id="dashBox" style="display:none">
      <div class="card">
        <h3 id="compTitle"></h3>
        <div id="recTotal" style="font-size:28px;font-weight:800;color:#34d399;margin-top:8px">$0.00</div>
      </div>
      <div class="card">
        <h4>Authorized Supplier Recovery Email Alias</h4>
        <p style="font-size:13px;color:#94a3b8">Enter a restricted email alias (e.g. ap-recovery@yourcompany.com) so our agent can submit credit claims to your vendors.</p>
        <input id="aliasInput" placeholder="ap-recovery@yourcompany.com">
        <button class="btn" onclick="saveAlias()">Save Authorized Email</button>
      </div>
      <div class="card">
        <h4>Active Supplier Claims</h4>
        <div id="claimsList" style="font-size:14px;color:#cbd5e1;white-space:pre-line"></div>
      </div>
    </div>
  </div>
  <script>
    let currentPin = "";
    async function login() {
      currentPin = document.getElementById('pinInput').value.trim();
      const r = await fetch('/api/client', { method:'POST', body:JSON.stringify({ pin: currentPin }) });
      const d = await r.json();
      if (!d.ok) return alert(d.error);
      document.getElementById('loginBox').style.display = 'none';
      document.getElementById('dashBox').style.display = 'block';
      document.getElementById('compTitle').innerText = d.client.company + " (" + d.client.plan + ")";
      document.getElementById('aliasInput').value = d.client.alias_email || "";
      let sum = 0, lines = [];
      (d.client.claims || []).forEach(c => { sum += c.amount; lines.push(c.vendor + ": $" + c.amount + " — " + c.status); });
      document.getElementById('recTotal').innerText = "$" + sum.toLocaleString() + " in Active Claims";
      document.getElementById('claimsList').innerText = lines.join("\\n") || "No claims dispatched yet.";
    }
    async function saveAlias() {
      await fetch('/api/client', { method:'POST', body:JSON.stringify({ pin: currentPin, action:'save_alias', alias_email: document.getElementById('aliasInput').value }) });
      alert("Saved!");
    }
  </script>
</body>
</html>`;
}

export function renderAdminPage() {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Admin HITL Hub</title><style>${CSS}</style></head>
<body>
  <div class="wrap">
    <h2 style="color:#34d399">Admin & Offline SMS HITL Command Center</h2>
    <div id="authCard" class="card">
      <input id="adminPass" type="password" placeholder="Admin Password">
      <button class="btn" onclick="loadAdmin()">Unlock Command Center</button>
    </div>
    <div id="adminPanel" style="display:none">
      <div class="card">
        <h3>1. Create Paying Client PIN</h3>
        <input id="cName" placeholder="Company Name (e.g. Tropical Foods Ltd)">
        <select id="cPlan">
          <option value="Monthly ($850 + 10%)">Monthly ($850 + 10%)</option>
          <option value="Annual ($8,500 + 7.5%)">Annual ($8,500 + 7.5%)</option>
        </select>
        <button class="btn" onclick="createClient()">Generate Client PIN</button>
        <div id="clientList" style="margin-top:12px;font-size:13px;color:#94a3b8;white-space:pre-line"></div>
      </div>
      <div class="card">
        <h3>2. Draft AI Supplier Claim (PII Masked)</h3>
        <input id="tPin" placeholder="Client PIN">
        <input id="tComp" placeholder="Client Company Name">
        <input id="tVend" placeholder="Supplier Name">
        <input id="tEmail" placeholder="Supplier AR Email">
        <input id="tInv" placeholder="Invoice #">
        <input id="tAmt" placeholder="Claim Amount (e.g. 4250)">
        <input id="tReason" placeholder="Discrepancy (e.g. Duplicate Payment)">
        <button class="btn" onclick="draftClaim()">Generate AI Draft & Queue HITL</button>
      </div>
      <div class="card">
        <h3>3. HITL Approval Queue (Tap or Reply Y### via SMS)</h3>
        <div id="queueList"></div>
      </div>
    </div>
  </div>
  <script>
    let pass = "";
    async function loadAdmin() {
      pass = document.getElementById('adminPass').value;
      const r = await fetch('/api/admin', { method:'POST', body:JSON.stringify({ password: pass, action:'load' }) });
      const d = await r.json();
      if (!d.ok) return alert("Wrong password");
      document.getElementById('authCard').style.display = 'none';
      document.getElementById('adminPanel').style.display = 'block';
      document.getElementById('clientList').innerText = d.clients.map(c => "PIN: " + c.pin + " — " + c.company + " (" + c.plan + ")").join("\\n");
      const q = document.getElementById('queueList');
      q.innerHTML = "";
      if (!d.tasks.length) q.innerText = "No tasks in queue.";
      d.tasks.forEach(t => {
        const box = document.createElement('div');
        box.style.cssText = "border-top:1px solid #1e293b;padding-top:12px;margin-top:12px";
        const h = document.createElement('strong');
        h.innerText = "HITL #" + t.taskId + " | " + t.company + " -> " + t.vendor + " ($" + t.amount + ") [" + t.status + "]";
        const p = document.createElement('pre');
        p.innerText = t.body;
        box.appendChild(h); box.appendChild(p);
        if (t.status === "PENDING_APPROVAL") {
          const b = document.createElement('button');
          b.className = "btn"; b.innerText = "Approve & Send Now";
          b.onclick = () => approve(t.taskId);
          box.appendChild(b);
        }
        q.appendChild(box);
      });
    }
    async function createClient() {
      const r = await fetch('/api/admin', { method:'POST', body:JSON.stringify({ password: pass, action:'create_client', company: document.getElementById('cName').value, plan: document.getElementById('cPlan').value }) });
      const d = await r.json();
      alert("Client PIN Created: " + d.pin); loadAdmin();
    }
    async function draftClaim() {
      const r = await fetch('/api/admin', { method:'POST', body:JSON.stringify({ password: pass, action:'draft_claim', pin: document.getElementById('tPin').value, company: document.getElementById('tComp').value, vendor: document.getElementById('tVend').value, vendorEmail: document.getElementById('tEmail').value, invoice: document.getElementById('tInv').value, amount: document.getElementById('tAmt').value, reason: document.getElementById('tReason').value }) });
      const d = await r.json();
      alert("Queued as HITL #" + d.task.taskId); loadAdmin();
    }
    async function approve(id) {
      await fetch('/api/admin', { method:'POST', body:JSON.stringify({ password: pass, action:'approve_task', taskId: id }) });
      alert("Approved & Dispatched!"); loadAdmin();
    }
  </script>
</body>
</html>`;
}
