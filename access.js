// access.js
const API_URL = "";

const els = {
  back: document.getElementById("btn-back"),
  refresh: document.getElementById("btn-refresh"),
  load: document.getElementById("btn-load"),
  prev: document.getElementById("btn-prev"),
  next: document.getElementById("btn-next"),
  collection: document.getElementById("collectionSelect"),
  limit: document.getElementById("limitInput"),
  skip: document.getElementById("skipInput"),
  rows: document.getElementById("rows"),
  jsonDetail: document.getElementById("jsonDetail"),
  closeDetail: document.getElementById("btn-close-detail"),
  chatLog: document.getElementById("chatLog"),
  chatText: document.getElementById("chatText"),
  send: document.getElementById("btn-send"),
  toast: document.getElementById("toast"),
};

function getAdminToken() {
  return (
    sessionStorage.getItem("adminToken") ||
    localStorage.getItem("realAdminPass") ||
    ""
  );
}

function toast(msg, type = "ok") {
  els.toast.classList.remove("hidden");
  els.toast.style.borderColor = type === "err" ? "#ff003c" : "#00ff41";
  els.toast.style.color = type === "err" ? "#ff003c" : "#00ff41";
  els.toast.textContent = msg;
  setTimeout(() => els.toast.classList.add("hidden"), 2200);
}

async function api(path, options = {}) {
  const token = getAdminToken();
  if (!token) {
    toast("Chưa có quyền Admin -> quay về đăng nhập FaceID.", "err");
    setTimeout(() => (window.location.href = "index.html"), 900);
    throw new Error("No admin token");
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-admin-pass": token,
      ...(options.headers || {}),
    },
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || `HTTP ${res.status}`);
  }
  return json;
}

async function loadCollections() {
  els.collection.innerHTML = "<option>Loading...</option>";
  try {
    const json = await api("/admin/mongo/collections", { method: "GET" });
    els.collection.innerHTML = "";
    json.collections.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      els.collection.appendChild(opt);
    });

    // ưu tiên collection log
    const prefer = ["NetworkAgg", "AccessLog"];
    const found = prefer.find((p) => json.collections.includes(p));
    if (found) els.collection.value = found;

    toast("Đã tải danh sách collections.");
  } catch (e) {
    console.error(e);
    toast(e.message, "err");
  }
}

function shortPreview(doc) {
  const clone = { ...doc };
  // giảm rác UI
  if (clone.events && Array.isArray(clone.events)) {
    clone.events = `[${clone.events.length} events]`;
  }
  if (clone.paths && typeof clone.paths === "object") {
    clone.paths = "[paths map]";
  }
  return JSON.stringify(clone).slice(0, 260) + (JSON.stringify(clone).length > 260 ? "..." : "");
}

function renderRows(docs, collectionName) {
  els.rows.innerHTML = "";

  if (!docs || docs.length === 0) {
    els.rows.innerHTML =
      '<tr><td colspan="3" style="color:#00cc33">Không có dữ liệu.</td></tr>';
    return;
  }

  docs.forEach((doc) => {
    const tr = document.createElement("tr");

    const tdId = document.createElement("td");
    tdId.textContent = doc._id;

    const tdPrev = document.createElement("td");
    tdPrev.className = "preview";
    tdPrev.textContent = shortPreview(doc);

    const tdAct = document.createElement("td");
    tdAct.style.display = "flex";
    tdAct.style.gap = "8px";

    const btnView = document.createElement("button");
    btnView.className = "btn btn-sm";
    btnView.innerHTML = '<i class="fa-solid fa-eye"></i>';
    btnView.title = "Xem chi tiết";
    btnView.onclick = () => {
      els.jsonDetail.textContent = JSON.stringify(doc, null, 2);
    };

    const btnDel = document.createElement("button");
    btnDel.className = "btn btn-sm btn-danger";
    btnDel.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
    btnDel.title = "Xóa bản ghi";
    btnDel.onclick = async () => {
      if (!confirm(`Xóa _id=${doc._id} trong ${collectionName}?`)) return;
      try {
        await api(`/admin/mongo/${encodeURIComponent(collectionName)}/${encodeURIComponent(doc._id)}`, {
          method: "DELETE",
        });
        toast("Đã xóa.");
        await loadData();
      } catch (e) {
        toast(e.message, "err");
      }
    };

    tdAct.appendChild(btnView);
    tdAct.appendChild(btnDel);

    tr.appendChild(tdId);
    tr.appendChild(tdPrev);
    tr.appendChild(tdAct);

    tr.onclick = () => {
      els.jsonDetail.textContent = JSON.stringify(doc, null, 2);
    };

    els.rows.appendChild(tr);
  });
}

async function loadData() {
  const collectionName = els.collection.value;
  const limit = parseInt(els.limit.value || "50", 10);
  const skip = parseInt(els.skip.value || "0", 10);

  els.rows.innerHTML =
    '<tr><td colspan="3" style="color:#00cc33">Đang tải...</td></tr>';

  try {
    const json = await api(
      `/admin/mongo/${encodeURIComponent(collectionName)}?limit=${limit}&skip=${skip}`,
      { method: "GET" }
    );
    renderRows(json.data, collectionName);
    toast(`Loaded ${collectionName} (${json.data.length} records).`);
  } catch (e) {
    console.error(e);
    els.rows.innerHTML =
      '<tr><td colspan="3" style="color:#ff003c">Lỗi tải dữ liệu.</td></tr>';
    toast(e.message, "err");
  }
}

// ===== ChatGPT =====
const chatMessages = [
  {
    role: "system",
    content: "Bạn là trợ lý của trang Admin quản lý truy cập. Trả lời NGẮN GỌN nhưng có cấu trúc rõ ràng, dễ đọc.\n\nYêu cầu định dạng:\n- Mỗi ý xuống dòng riêng.\n- Ưu tiên gạch đầu dòng (-) và đánh số khi cần.\n- Nếu có: chia các mục: TÓM TẮT / PHÁT HIỆN / KHUYẾN NGHỊ / CẢNH BÁO.\n- Tránh viết một đoạn dài liền nhau.",
  },
];

function formatForDisplay(text) {
  let t = String(text ?? "");
  // chuẩn hóa xuống dòng
  t = t.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // gọn khoảng trắng cuối dòng + giới hạn dòng trống
  t = t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");

  // Nếu AI trả về 1 đoạn dài không có \n thì tự chẻ theo câu để dễ đọc
  if (!t.includes("\n") && t.length > 180) {
    t = t.replace(/([.!?])\s+(?=\S)/g, "$1\n");
  }

  return t.trim();
}

function addChat(role, content) {

  const div = document.createElement("div");
  div.className = "bubble" + (role === "user" ? " me" : "");
  div.innerHTML = `<div class="role">${role.toUpperCase()}</div><div class="content"></div>`;
  div.querySelector(".content").textContent = formatForDisplay(content);
  els.chatLog.appendChild(div);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

async function sendChat() {
  const text = (els.chatText.value || "").trim();
  if (!text) return;

  els.chatText.value = "";
  chatMessages.push({ role: "user", content: text });
  addChat("user", text);

  els.send.disabled = true;

  try {
    const json = await api("/admin/chatgpt", {
      method: "POST",
      body: JSON.stringify({
        model: "gemini-2.5-flash",
        messages: chatMessages,
        temperature: 0.3,
      }),
    });

    const reply = json.reply || "(empty)";
    chatMessages.push({ role: "assistant", content: reply });
    addChat("assistant", reply);
  } catch (e) {
    console.error(e);
    addChat("assistant", `Lỗi: ${e.message}`);
    toast(e.message, "err");
  } finally {
    els.send.disabled = false;
  }
}

// ===== events =====
els.back.onclick = () => (window.location.href = "index.html");
els.refresh.onclick = async () => {
  await loadCollections();
  await loadData();
};
els.load.onclick = loadData;

els.prev.onclick = () => {
  const skip = Math.max(parseInt(els.skip.value || "0", 10) - parseInt(els.limit.value || "50", 10), 0);
  els.skip.value = String(skip);
  loadData();
};
els.next.onclick = () => {
  const skip = Math.max(parseInt(els.skip.value || "0", 10) + parseInt(els.limit.value || "50", 10), 0);
  els.skip.value = String(skip);
  loadData();
};

els.closeDetail.onclick = () => {
  els.jsonDetail.textContent = "Chọn một dòng để xem chi tiết...";
};

document.querySelectorAll(".chip").forEach((c) => {
  c.addEventListener("click", () => {
    const name = c.getAttribute("data-collection");
    if (name) {
      els.collection.value = name;
      els.skip.value = "0";
      loadData();
    }
  });
});

els.send.onclick = sendChat;
els.chatText.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
});

(async function init() {
  await loadCollections();
  await loadData();
  addChat("assistant", "Xin chào Admin. Mở tab MongoDB để xem log, hoặc hỏi mình về truy cập đáng ngờ.");
})();
