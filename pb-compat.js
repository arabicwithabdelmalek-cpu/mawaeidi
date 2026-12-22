/* Mawaeidi | PocketBase browser compatibility layer.
 *
 * The app was written against supabase-js. Instead of rewriting ~200 call
 * sites, this file re-implements the slice of the Supabase client the app uses
 * (PostgREST query builder, Auth, Storage, Realtime postgres_changes and
 * functions.invoke) on top of the Mawaeidi PocketBase instance.
 *
 * Load it in place of the supabase-js CDN bundle. API differences are handled
 * here so product code keeps using cloud.from(...), cloud.auth, cloud.storage
 * and cloud.channel(...) exactly as before.
 */
(() => {
  "use strict";
  if (window.supabase && window.supabase.__mawaeidiCompat) return;

  const SESSION_KEY = "mawaeidi.pb.session.v1";

  // ------------------------------------------------------------- view mode
  // «ادخل حسابه»: the administrator opens index.html?view=<account id> (inside
  // the admin page) to see the whole app exactly as that account sees it.
  // Reads go to /api/mawaeidi/admin/view/<id>/… (the server limits them to that
  // account's rows after an audited preview), every write is refused here, and
  // this page keeps its own copy of localStorage in memory so nothing of that
  // account is saved on the administrator's device.
  const VIEW = (() => {
    try {
      const id = new URLSearchParams(location.search).get("view") || "";
      return /^[A-Za-z0-9_-]{6,64}$/.test(id) ? { id, user: null, error: "", loading: null } : null;
    } catch { return null; }
  })();

  function memoryStorage(seed) {
    const map = new Map(seed);
    return {
      get length() { return map.size; },
      key(index) { return Array.from(map.keys())[index] ?? null; },
      getItem(key) { key = String(key); return map.has(key) ? map.get(key) : null; },
      setItem(key, value) { map.set(String(key), String(value)); },
      removeItem(key) { map.delete(String(key)); },
      clear() { map.clear(); }
    };
  }

  function copyStorage(name) {
    const out = [];
    try {
      const real = window[name];
      for (let i = 0; i < real.length; i++) {
        const key = real.key(i);
        if (key !== null) out.push([key, real.getItem(key)]);
      }
    } catch { /* storage can be unavailable */ }
    return out;
  }

  if (VIEW) {
    try {
      const local = memoryStorage(copyStorage("localStorage"));
      const session = memoryStorage(copyStorage("sessionStorage"));
      // The account was already set up on its own devices: no onboarding here.
      local.setItem("mawaeidi.v2.onboarded." + VIEW.id, "1");
      local.setItem("mawaeidi.v2.seen", "1");
      Object.defineProperty(window, "localStorage", { configurable: true, get: () => local });
      Object.defineProperty(window, "sessionStorage", { configurable: true, get: () => session });
      if (window.localStorage !== local) VIEW.error = "storage";
    } catch {
      VIEW.error = "storage";
    }
  }

  // Tells the page (v2/host.js) what happened, so it can show the bar, a note or an error.
  function viewTell(type, detail) {
    try {
      window.dispatchEvent(new CustomEvent("mawaeidi-view", { detail: { type, detail: detail || "" } }));
    } catch { /* old browsers */ }
  }

  function viewRefused() {
    viewTell("readonly");
    return { message: "view_only", code: "view_only", status: 403, details: null };
  }

  // Maps a request of the viewed account to the administrator's read-only view.
  function viewPath(method, path) {
    if (VIEW.error) throw { message: "view_unavailable", code: "view_unavailable", status: 403, details: null };
    const base = "/api/mawaeidi/admin/view/" + encodeURIComponent(VIEW.id);
    const records = /^\/api\/collections\/([A-Za-z0-9_]+)\/records(\?.*)?$/.exec(path);
    if (method === "GET" && records && records[1] !== "users") return base + "/records/" + records[1] + (records[2] || "");
    const sign = /^\/api\/mawaeidi\/storage-sign\/([^/?]+)$/.exec(path);
    if (method === "POST" && sign) return base + "/storage-sign/" + sign[1];
    if (method === "POST" && path === "/api/collections/users/auth-refresh") return path;
    if (method === "GET" && (path === "/api/mawaeidi/meta" || path.indexOf(base) === 0)) return path;
    throw viewRefused();
  }

  async function viewUser(st) {
    if (VIEW.user) return VIEW.user;
    if (!VIEW.loading) {
      VIEW.loading = request(st, "/api/mawaeidi/admin/view/" + encodeURIComponent(VIEW.id))
        .then(data => {
          VIEW.user = mapUser({ id: data.id, email: data.email, created: data.created, updated: data.updated,
            user_metadata: { full_name: data.name || "" } });
          viewTell("ready", data.name || data.email || "");
          return VIEW.user;
        })
        .catch(error => {
          VIEW.error = String((error && (error.code || error.message)) || "view_failed");
          viewTell("error", VIEW.error);
          return null;
        })
        .finally(() => { VIEW.loading = null; });
    }
    return VIEW.loading;
  }
  // PocketBase ids for migrated rows are UUIDs, so any key value is parsed as a
  // plain string rather than a number.
  const NUMERIC_RE = /^-?\d+(?:\.\d+)?$/;

  // Every createClient() owns its session, listeners and channels so two
  // clients on one page (e.g. admin + student views) never share a login.
  // Only the storage key is shared, mirroring how supabase-js persists sessions.
  function createState() {
    return {
      baseUrl: "",
      token: "",
      user: null,
      listeners: [],
      recovery: null,
      channels: new Set(),
      metaInfo: null,
      client: null
    };
  }

  // ------------------------------------------------------------------ helpers
  function errorFrom(status, data) {
    const raw = data && typeof data === "object" ? data : {};
    const message = String(raw.message || raw.error || data || ("HTTP " + status));
    let code = raw.code !== undefined && raw.code !== null ? String(raw.code) : String(status);
    const probe = message + " " + JSON.stringify(raw.data || raw.details || null);
    if (/unique|already exists|duplicate|constraint/i.test(probe)) code = "23505";
    else if (/admin_only/i.test(message)) code = "42501";
    else if (/authentication_required|sign_in_required|not_authenticated/i.test(message)) code = "401";
    return { message, code, status, details: raw };
  }

  function toError(value) {
    if (value && typeof value === "object" && value.message) {
      if (value.code && value.status !== undefined) return value;
      return { message: String(value.message), code: "unexpected", status: 0, details: value };
    }
    return { message: String(value || "unexpected_error"), code: "unexpected", status: 0, details: null };
  }

  function trimSlash(value) {
    return String(value || "").replace(/\/+$/, "");
  }

  function decodeJwt(token) {
    try {
      const part = String(token).split(".")[1];
      if (!part) return null;
      const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  }

  function tokenExpired(token) {
    const payload = decodeJwt(token);
    if (!payload || !payload.exp) return false;
    return payload.exp * 1000 <= Date.now() + 60000;
  }

  function mapUser(record) {
    if (!record) return null;
    const meta = record.user_metadata && typeof record.user_metadata === "object"
      ? record.user_metadata
      : { full_name: record.name || "" };
    return {
      id: record.id,
      email: record.email || "",
      created_at: record.created_at || record.created || null,
      updated_at: record.updated || null,
      last_sign_in_at: record.last_sign_in_at || null,
      user_metadata: meta,
      app_metadata: { provider: "email", providers: ["email"] },
      aud: "authenticated",
      role: "authenticated"
    };
  }

  function sessionFor(st, token, user) {
    if (!token) return null;
    const payload = decodeJwt(token);
    return {
      access_token: token,
      token_type: "bearer",
      expires_in: payload && payload.exp ? Math.max(0, payload.exp - Math.floor(Date.now() / 1000)) : 432000,
      expires_at: payload && payload.exp ? payload.exp : Math.floor(Date.now() / 1000) + 432000,
      refresh_token: "",
      user: user || st.user
    };
  }

  function readStoredSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.token) return null;
      return { token: parsed.token, user: parsed.user || null };
    } catch {
      return null;
    }
  }

  function writeStoredSession(st, token, user) {
    st.token = token || "";
    st.user = user || null;
    try {
      if (!token) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user: st.user }));
    } catch { /* storage can be unavailable in private modes */ }
  }

  function emit(st, event, session) {
    for (const listener of st.listeners.slice()) {
      try {
        listener.callback(event, session);
      } catch (error) {
        console.warn("Mawaeidi auth listener failed.", error);
      }
    }
  }

  async function request(st, path, options = {}) {
    const { method = "GET", body, form, auth = true, retry = true, headers = {} } = options;
    if (VIEW) path = viewPath(method, path);
    const finalHeaders = Object.assign({}, headers);
    if (auth && st.token) finalHeaders.Authorization = "Bearer " + st.token;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
      finalHeaders["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetch(st.baseUrl + path, {
        method,
        headers: finalHeaders,
        body: payload,
        credentials: "omit",
        cache: "no-store"
      });
    } catch (cause) {
      throw { message: "network_error", code: "network_error", status: 0, details: cause };
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    if (!response.ok) {
      if (response.status === 401 && auth && retry && st.token) {
        const refreshed = await refreshToken(st).catch(() => null);
        if (refreshed) return request(st, path, Object.assign({}, options, { retry: false }));
      }
      throw errorFrom(response.status, data);
    }
    return data;
  }

  async function refreshToken(st) {
    const stored = readStoredSession();
    if (!stored || !stored.token) return null;
    st.token = stored.token;
    const data = await request(st, "/api/collections/users/auth-refresh", { method: "POST", retry: false });
    if (!data || !data.token) return null;
    writeStoredSession(st, data.token, mapUser(data.record));
    return data.token;
  }

  // ------------------------------------------------------------- filter engine
  function filterLiteral(value) {
    if (value === null || value === undefined) return '""';
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : '""';
    if (typeof value === "boolean") return value ? "true" : "false";
    return '"' + String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  }

  function compareNode(op, column, value) {
    const field = column;
    if (op === "is") return value === null ? `${field} = ""` : `${field} != ""`;
    if (op === "in") {
      const list = Array.isArray(value) ? value : [];
      if (!list.length) return "1 = 0";
      return "(" + list.map(item => `${field} = ${filterLiteral(item)}`).join(" || ") + ")";
    }
    if (value === null || value === undefined) {
      if (op === "eq") return `${field} = ""`;
      if (op === "neq") return `${field} != ""`;
    }
    const symbol = { eq: "=", neq: "!=", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op];
    if (!symbol) throw { message: "unsupported_operator_" + op, code: "unexpected", status: 0 };
    return `${field} ${symbol} ${filterLiteral(value)}`;
  }

  function negateNode(node) {
    if (node.t === "cmp") {
      const inverse = { eq: "neq", neq: "eq", gt: "lte", gte: "lt", lt: "gte", lte: "gt" }[node.op];
      if (inverse) return compareNode(inverse, node.column, node.value);
      if (node.op === "is") return node.value === null ? `${node.column} != ""` : `${node.column} = ""`;
    }
    return "!(" + nodeToFilter(node) + ")";
  }

  function nodeToFilter(node) {
    if (!node) return "";
    if (node.t === "cmp") return compareNode(node.op, node.column, node.value);
    if (node.t === "not") return negateNode(node.node);
    const joiner = node.t === "or" ? " || " : " && ";
    const parts = node.items.map(nodeToFilter).filter(Boolean);
    if (!parts.length) return "";
    if (parts.length === 1) return parts[0];
    return "(" + parts.join(joiner) + ")";
  }

  function splitTopLevel(raw) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let index = 0; index < raw.length; index++) {
      const char = raw[index];
      if (char === "(") depth++;
      else if (char === ")") depth--;
      else if (char === "," && depth === 0) {
        parts.push(raw.slice(start, index));
        start = index + 1;
      }
    }
    parts.push(raw.slice(start));
    return parts.map(part => part.trim()).filter(Boolean);
  }

  function isFullyWrapped(text, prefix) {
    if (!text.startsWith(prefix) || !text.endsWith(")")) return false;
    let depth = 0;
    for (let index = prefix.length - 1; index < text.length; index++) {
      const char = text[index];
      if (char === "(") depth++;
      else if (char === ")") {
        depth--;
        if (depth === 0) return index === text.length - 1;
      }
    }
    return false;
  }

  function parsePostgrestNode(raw) {
    const text = String(raw || "").trim();
    if (!text) return null;
    if (isFullyWrapped(text, "and(")) {
      return { t: "and", items: splitTopLevel(text.slice(4, -1)).map(parsePostgrestNode).filter(Boolean) };
    }
    if (isFullyWrapped(text, "or(")) {
      return { t: "or", items: splitTopLevel(text.slice(3, -1)).map(parsePostgrestNode).filter(Boolean) };
    }
    if (/^not\./i.test(text)) {
      return { t: "not", node: parsePostgrestNode(text.slice(4)) };
    }
    const match = /^([A-Za-z0-9_]+)\.(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/.exec(text);
    if (!match) throw { message: "unsupported_filter_" + text, code: "unexpected", status: 0 };
    const column = match[1];
    const op = match[2];
    let valueText = match[3];
    if (op === "in") {
      let inner = valueText.trim();
      if (inner.startsWith("(") && inner.endsWith(")")) inner = inner.slice(1, -1);
      const values = inner ? inner.split(",").map(item => item.trim()) : [];
      return { t: "cmp", op, column, value: values };
    }
    if (valueText === "null") return { t: "cmp", op, column, value: null };
    if (valueText === "true" || valueText === "false") return { t: "cmp", op, column, value: valueText === "true" };
    if (NUMERIC_RE.test(valueText)) return { t: "cmp", op, column, value: Number(valueText) };
    if (valueText.startsWith('"') && valueText.endsWith('"')) valueText = valueText.slice(1, -1);
    return { t: "cmp", op, column, value: valueText };
  }

  // ------------------------------------------------------------ query builder
  function notifyChannels(st, table) {
    for (const channel of st.channels) {
      if (typeof channel.invalidate === "function") channel.invalidate(table);
    }
  }

  class Query {
    constructor(table, st) {
      this.table = table;
      this.state = st;
      this.nodes = [];
      this.orders = [];
      this.limitValue = null;
      this.offsetValue = 0;
      this.returning = null;
      this.operation = "select";
      this.values = null;
      this.options = {};
    }

    _cmp(op, column, value) {
      this.nodes.push({ t: "cmp", op, column, value });
      return this;
    }
    eq(column, value) { return this._cmp("eq", column, value); }
    neq(column, value) { return this._cmp("neq", column, value); }
    gt(column, value) { return this._cmp("gt", column, value); }
    gte(column, value) { return this._cmp("gte", column, value); }
    lt(column, value) { return this._cmp("lt", column, value); }
    lte(column, value) { return this._cmp("lte", column, value); }
    is(column, value) { return this._cmp("is", column, value); }
    in(column, values) { return this._cmp("in", column, values); }
    like(column, value) { return this._cmp("eq", column, value); }
    ilike(column, value) { return this._cmp("eq", column, value); }
    contains(column, value) { return this._cmp("in", column, Array.isArray(value) ? value : [value]); }

    not(column, op, value) {
      let node;
      if (op === "in") node = { t: "cmp", op: "in", column, value: Array.isArray(value) ? value : [] };
      else if (op === "is") node = { t: "cmp", op: "is", column, value };
      else node = { t: "cmp", op, column, value };
      this.nodes.push({ t: "not", node });
      return this;
    }

    or(raw) {
      const items = splitTopLevel(String(raw || "")).map(parsePostgrestNode).filter(Boolean);
      if (items.length === 1) this.nodes.push(items[0]);
      else if (items.length) this.nodes.push({ t: "or", items });
      return this;
    }

    match(object) {
      for (const [column, value] of Object.entries(object || {})) this._cmp("eq", column, value);
      return this;
    }

    order(column, options = {}) {
      const ascending = options.ascending !== false;
      this.orders.push((ascending ? "" : "-") + column);
      return this;
    }

    limit(count) {
      this.limitValue = Number(count) || 0;
      return this;
    }

    range(from, to) {
      this.offsetValue = Math.max(0, Number(from) || 0);
      this.limitValue = Math.max(0, (Number(to) || 0) - this.offsetValue + 1);
      return this;
    }

    select(columns = "*") {
      this.returning = columns || "*";
      return this;
    }

    insert(values) {
      this.operation = "insert";
      this.values = values;
      return this;
    }

    update(values) {
      this.operation = "update";
      this.values = values;
      return this;
    }

    upsert(values, options = {}) {
      this.operation = "upsert";
      this.values = values;
      this.options = options || {};
      return this;
    }

    delete() {
      this.operation = "delete";
      return this;
    }

    single() { return this._run("single"); }
    maybeSingle() { return this._run("maybe"); }

    then(resolve, reject) {
      return this._run("many").then(resolve, reject);
    }

    catch(reject) {
      return this._run("many").catch(reject);
    }

    filterExpression() {
      return this.nodes.map(nodeToFilter).filter(Boolean).join(" && ");
    }

    sortExpression() {
      return this.orders.join(",");
    }

    project(rows) {
      const columns = this.returning;
      if (!columns || columns === "*") return rows;
      const fields = columns.split(",").map(item => item.trim()).filter(Boolean);
      return rows.map(row => {
        const out = {};
        for (const field of fields) out[field] = row[field] === undefined ? null : row[field];
        return out;
      });
    }

    // Read just one server page. The legacy range() method slices after
    // fetching every row, which is inappropriate for a long lesson history.
    async fetchPage(page, perPage) {
      if (this.operation !== "select" || !Number.isInteger(page) || page < 1 ||
          !Number.isInteger(perPage) || perPage < 1 || perPage > 500) throw Error("invalid_page");
      const params = new URLSearchParams({page:String(page), perPage:String(perPage), skipTotal:"1"});
      if (this.filterExpression()) params.set("filter", this.filterExpression());
      if (this.sortExpression()) params.set("sort", this.sortExpression());
      if (this.returning && this.returning !== "*") params.set("fields", this.returning);
      const data = await request(this.state, `/api/collections/${encodeURIComponent(this.table)}/records?${params}`);
      if (!Array.isArray(data?.items)) throw Error("invalid_page");
      return data.items;
    }

    async fetchAll(filter, sort) {
      const rows = [];
      for (let page = 1; page <= 40; page++) {
        const params = new URLSearchParams({ page: String(page), perPage: "500", skipTotal: "1" });
        if (filter) params.set("filter", filter);
        if (sort) params.set("sort", sort);
        const data = await request(this.state, `/api/collections/${encodeURIComponent(this.table)}/records?${params}`);
        const items = (data && data.items) || [];
        rows.push(...items);
        if (items.length < 500) break;
        if (rows.length >= 20000) break;
      }
      return rows;
    }

    applyWindow(rows) {
      let out = rows;
      if (this.limitValue !== null) {
        out = out.slice(this.offsetValue, this.offsetValue + this.limitValue);
      } else if (this.offsetValue) {
        out = out.slice(this.offsetValue);
      }
      return out;
    }

    async _run(mode) {
      try {
        const filter = this.filterExpression();
        const sort = this.sortExpression();
        let rows = [];

        if (this.operation === "select") {
          rows = this.applyWindow(await this.fetchAll(filter, sort));
          rows = this.project(rows);
        } else if (this.operation === "insert") {
          rows = await this._insert();
        } else if (this.operation === "update") {
          rows = await this._update(filter, sort);
        } else if (this.operation === "upsert") {
          rows = await this._upsert();
        } else if (this.operation === "delete") {
          rows = await this._delete(filter, sort);
        }

        if (this.operation !== "select" && this.returning) rows = this.project(rows);

        if (this.operation !== "select") notifyChannels(this.state, this.table);

        if (mode === "single") {
          if (!rows.length) {
            return {
              data: null,
              error: errorFrom(406, { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" })
            };
          }
          return { data: rows[0], error: null };
        }
        if (mode === "maybe") return { data: rows.length ? rows[0] : null, error: null };

        if (this.operation === "select") return { data: rows, error: null, count: rows.length };
        return { data: this.returning ? rows : null, error: null };
      } catch (error) {
        return { data: null, error: toError(error) };
      }
    }

    async _insert() {
      const values = Array.isArray(this.values) ? this.values : [this.values];
      const created = [];
      for (const value of values) {
        if (!value) continue;
        const body = {};
        for (const [key, item] of Object.entries(value)) {
          if (item !== undefined) body[key] = item;
        }
        const data = await request(this.state, `/api/collections/${encodeURIComponent(this.table)}/records`, {
          method: "POST",
          body
        });
        created.push(data);
      }
      return created;
    }

    async _update(filter, sort) {
      const rows = await this.fetchAll(filter, sort);
      const targets = this.applyWindow(rows);
      const updated = [];
      for (const row of targets) {
        const body = {};
        for (const [key, item] of Object.entries(this.values || {})) {
          if (item !== undefined) body[key] = item;
        }
        const data = await request(
          this.state,
          `/api/collections/${encodeURIComponent(this.table)}/records/${encodeURIComponent(row.id)}`,
          { method: "PATCH", body }
        );
        updated.push(data);
      }
      return updated;
    }

    async _upsert() {
      const values = Array.isArray(this.values) ? this.values : [this.values];
      const conflictKeys = String(this.options.onConflict || "id")
        .split(",").map(item => item.trim()).filter(Boolean);
      const results = [];
      for (const value of values) {
        if (!value) continue;
        let existing = null;
        const hasConflict = conflictKeys.length && conflictKeys.every(key => value[key] !== undefined && value[key] !== null);
        if (hasConflict) {
          const filter = conflictKeys
            .map(key => `${key} = ${filterLiteral(value[key])}`)
            .join(" && ");
          const found = await this.fetchAll(filter, "");
          existing = found[0] || null;
        }
        if (existing) {
          if (this.options.ignoreDuplicates) {
            results.push(existing);
            continue;
          }
          const body = {};
          for (const [key, item] of Object.entries(value)) {
            if (item !== undefined) body[key] = item;
          }
          for (const key of conflictKeys) delete body[key];
          const data = await request(
            this.state,
            `/api/collections/${encodeURIComponent(this.table)}/records/${encodeURIComponent(existing.id)}`,
            { method: "PATCH", body }
          );
          results.push(data);
          continue;
        }
        const body = {};
        for (const [key, item] of Object.entries(value)) {
          if (item !== undefined) body[key] = item;
        }
        const data = await request(this.state, `/api/collections/${encodeURIComponent(this.table)}/records`, {
          method: "POST",
          body
        });
        results.push(data);
      }
      return results;
    }

    async _delete(filter, sort) {
      const rows = await this.fetchAll(filter, sort);
      const targets = this.applyWindow(rows);
      for (const row of targets) {
        await request(
          this.state,
          `/api/collections/${encodeURIComponent(this.table)}/records/${encodeURIComponent(row.id)}`,
          { method: "DELETE" }
        );
      }
      return targets;
    }
  }

  // --------------------------------------------------------------------- auth
  function detectRecoveryToken() {
    try {
      const query = new URLSearchParams(location.search);
      const hash = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
      if (query.get("type") === "recovery" && query.get("token")) return query.get("token");
      if (hash.get("type") === "recovery" && hash.get("token")) return hash.get("token");
    } catch { /* ignore malformed URLs */ }
    return "";
  }

  function createAuth(st) {
    if (VIEW) {
      const refuse = async () => ({ data: null, error: viewRefused() });
      return {
        async getSession() {
          const stored = readStoredSession();
          if (!stored || !stored.token) return { data: { session: null }, error: null };
          st.token = stored.token;
          if (tokenExpired(stored.token)) await refreshToken(st).catch(() => null);
          const user = await viewUser(st);
          return { data: { session: user ? sessionFor(st, st.token, user) : null }, error: null };
        },
        async getUser() {
          const user = await viewUser(st);
          return user ? { data: { user }, error: null } : { data: { user: null }, error: errorFrom(403, { message: VIEW.error }) };
        },
        signInWithPassword: refuse,
        updateUser: refuse,
        resetPasswordForEmail: refuse,
        setSession: refuse,
        async signOut() { viewTell("exit"); return { error: null }; },
        onAuthStateChange(callback) {
          st.listeners.push({ callback });
          return { data: { subscription: { unsubscribe() { st.listeners = st.listeners.filter(item => item.callback !== callback); } } } };
        }
      };
    }
    return {
    async getSession() {
      try {
        const recoveryToken = st.recovery && st.recovery.token;
        if (recoveryToken && !readStoredSession()) {
          const user = st.recovery.user;
          return { data: { session: sessionFor(st, "recovery:" + recoveryToken, user) }, error: null };
        }
        const stored = readStoredSession();
        if (!stored) return { data: { session: null }, error: null };
        writeStoredSession(st, stored.token, stored.user ? mapUser(stored.user) : null);
        if (tokenExpired(stored.token)) {
          const refreshed = await refreshToken(st).catch(() => null);
          if (!refreshed) {
            writeStoredSession(st, "", null);
            return { data: { session: null }, error: null };
          }
        }
        return { data: { session: sessionFor(st, st.token, st.user) }, error: null };
      } catch (error) {
        return { data: { session: null }, error: toError(error) };
      }
    },

    async getUser() {
      try {
        if (st.recovery && !readStoredSession()) {
          return { data: { user: st.recovery.user }, error: null };
        }
        const stored = readStoredSession();
        if (!stored) return { data: { user: null }, error: errorFrom(401, { message: "not_authenticated" }) };
        writeStoredSession(st, stored.token, stored.user ? mapUser(stored.user) : null);
        const data = await request(st, "/api/collections/users/auth-refresh", { method: "POST" });
        const user = mapUser(data.record);
        writeStoredSession(st, data.token, user);
        return { data: { user }, error: null };
      } catch (error) {
        const mapped = toError(error);
        if (mapped.status === 401 || mapped.status === 403 || mapped.status === 404) writeStoredSession(st, "", null);
        return { data: { user: null }, error: mapped };
      }
    },

    async signInWithPassword(credentials = {}) {
      try {
        const email = String(credentials.email || "").trim();
        const password = String(credentials.password || "");
        if (!email || !password) return { data: null, error: errorFrom(400, { message: "invalid_credentials" }) };
        st.recovery = null;
        const data = await request(st, "/api/collections/users/auth-with-password", {
          method: "POST",
          auth: false,
          body: { identity: email, password }
        });
        const user = mapUser(data.record);
        writeStoredSession(st, data.token, user);
        const session = sessionFor(st, data.token, user);
        emit(st, "SIGNED_IN", session);
        return { data: { user, session }, error: null };
      } catch (error) {
        return { data: null, error: toError(error) };
      }
    },

    async signOut() {
      try {
        writeStoredSession(st, "", null);
        st.recovery = null;
        for (const channel of Array.from(st.channels)) channel._stop();
        emit(st, "SIGNED_OUT", null);
        return { error: null };
      } catch (error) {
        return { error: toError(error) };
      }
    },

    async updateUser(attributes = {}) {
      try {
        const recovery = st.recovery;
        if (recovery && attributes.password) {
          await request(st, "/api/collections/users/confirm-password-reset", {
            method: "POST",
            auth: false,
            body: { token: recovery.token, password: String(attributes.password), passwordConfirm: String(attributes.password) }
          });
          st.recovery = null;
          const signed = await request(st, "/api/collections/users/auth-with-password", {
            method: "POST",
            auth: false,
            body: { identity: recovery.user.email, password: String(attributes.password) }
          });
          const user = mapUser(signed.record);
          writeStoredSession(st, signed.token, user);
          const session = sessionFor(st, signed.token, user);
          emit(st, "USER_UPDATED", session);
          return { data: { user }, error: null };
        }

        if (attributes.password) {
          const data = await request(st, "/api/mawaeidi/auth/change-password", {
            method: "POST",
            body: { password: String(attributes.password), current_password: String(attributes.current_password || "") }
          });
          const user = mapUser(data.user);
          if (user) writeStoredSession(st, st.token, user);
          emit(st, "USER_UPDATED", sessionFor(st, st.token, user));
          return { data: { user }, error: null };
        }

        if (attributes.email) {
          const data = await request(st, "/api/mawaeidi/auth/change-email", {
            method: "POST",
            body: { email: String(attributes.email) }
          });
          const user = mapUser(data.user);
          if (user) writeStoredSession(st, st.token, user);
          emit(st, "USER_UPDATED", sessionFor(st, st.token, user));
          return { data: { user }, error: null };
        }

        const metadata = attributes.data || {};
        const body = {};
        if (typeof metadata.full_name === "string") body.name = metadata.full_name.trim().slice(0, 200);
        if (!Object.keys(body).length) return { data: { user: st.user }, error: null };

        const current = await request(st, "/api/collections/users/auth-refresh", { method: "POST" });
        const record = current.record || {};
        const updated = await request(st,
          `/api/collections/users/records/${encodeURIComponent(record.id)}`,
          { method: "PATCH", body }
        );
        const user = mapUser(updated);
        writeStoredSession(st, st.token, user);
        emit(st, "USER_UPDATED", sessionFor(st, st.token, user));
        return { data: { user }, error: null };
      } catch (error) {
        return { data: null, error: toError(error) };
      }
    },

    async resetPasswordForEmail(email, options = {}) {
      try {
        const address = String(email || "").trim().toLowerCase();
        if (!address) return { data: null, error: errorFrom(400, { message: "invalid_email" }) };
        await request(st, "/api/collections/users/request-password-reset", {
          method: "POST",
          auth: false,
          body: { email: address }
        });
        return { data: { redirect: options.redirectTo || null }, error: null };
      } catch (error) {
        return { data: null, error: toError(error) };
      }
    },

    onAuthStateChange(callback) {
      st.listeners.push({ callback });
      return {
        data: {
          subscription: {
            unsubscribe() {
              st.listeners = st.listeners.filter(item => item.callback !== callback);
            }
          }
        }
      };
    },

    async setSession(input = {}) {
      try {
        const token = String((input && (input.access_token || input.token)) || "");
        if (!token) return { data: { session: null }, error: errorFrom(400, { message: "invalid_token" }) };
        writeStoredSession(st, token, st.user);
        const data = await request(st, "/api/collections/users/auth-refresh", { method: "POST" });
        const user = mapUser(data.record);
        writeStoredSession(st, data.token, user);
        const session = sessionFor(st, data.token, user);
        emit(st, "SIGNED_IN", session);
        return { data: { session }, error: null };
      } catch (error) {
        return { data: { session: null }, error: toError(error) };
      }
    }
    };
  }

  // ---------------------------------------------------------------- storage
  function storageBucket(st, bucket) {
    const name = String(bucket || "");
    async function sign(paths) {
      const list = Array.isArray(paths) ? paths : [paths];
      const data = await request(st, `/api/mawaeidi/storage-sign/${encodeURIComponent(name)}`, {
        method: "POST",
        body: { paths: list }
      });
      return (data && data.urls) || [];
    }
    return {
      async upload(path, file, options = {}) {
        try {
          const form = new FormData();
          form.append("path", path);
          form.append("upsert", options.upsert ? "true" : "false");
          const fileName = String(path || "file").split("/").pop() || "file";
          let blob = file;
          if (blob instanceof Blob && !blob.type && options.contentType) {
            blob = new Blob([blob], { type: options.contentType });
          }
          form.append("file", blob, fileName);
          const data = await request(st, `/api/mawaeidi/storage/${encodeURIComponent(name)}`, {
            method: "POST",
            form
          });
          return { data: { path: data && data.path, id: data && data.id, fullPath: name + "/" + path }, error: null };
        } catch (error) {
          return { data: null, error: toError(error) };
        }
      },

      async download(path) {
        try {
          const urls = await sign([path]);
          const entry = urls[0];
          if (!entry || !entry.signedUrl) {
            return { data: null, error: errorFrom(404, { message: entry && entry.error ? entry.error : "not_found" }) };
          }
          const response = await fetch(st.baseUrl + entry.signedUrl, { credentials: "omit", cache: "no-store" });
          if (!response.ok) {
            return { data: null, error: errorFrom(response.status, { message: "not_found" }) };
          }
          return { data: await response.blob(), error: null };
        } catch (error) {
          return { data: null, error: toError(error) };
        }
      },

      async remove(paths) {
        try {
          const list = Array.isArray(paths) ? paths : [paths];
          const data = await request(st, `/api/mawaeidi/storage/${encodeURIComponent(name)}`, {
            method: "DELETE",
            body: { paths: list }
          });
          return { data: { removed: (data && data.removed) || 0 }, error: null };
        } catch (error) {
          return { data: null, error: toError(error) };
        }
      },

      async createSignedUrl(path, expiresIn) {
        try {
          const urls = await sign([path]);
          const entry = urls[0];
          if (!entry || !entry.signedUrl) {
            return { data: null, error: errorFrom(404, { message: entry && entry.error ? entry.error : "not_found" }) };
          }
          return {
            data: { signedUrl: st.baseUrl + entry.signedUrl, path: entry.path || path, expiresIn: expiresIn || 3600 },
            error: null
          };
        } catch (error) {
          return { data: null, error: toError(error) };
        }
      },

      async createSignedUrls(paths, expiresIn) {
        try {
          const list = Array.isArray(paths) ? paths : [paths];
          const urls = await sign(list);
          const map = new Map(urls.map(entry => [entry.path, entry]));
          return {
            data: list.map(path => {
              const entry = map.get(path);
              if (!entry || !entry.signedUrl) {
                return { path, signedUrl: null, error: (entry && entry.error) || "not_found" };
              }
              return { path, signedUrl: st.baseUrl + entry.signedUrl, error: null, expiresIn: expiresIn || 3600 };
            }),
            error: null
          };
        } catch (error) {
          return { data: null, error: toError(error) };
        }
      }
    };
  }

  // --------------------------------------------------------------- realtime
  class Channel {
    constructor(name, st) {
      this.name = name;
      this.state = st;
      this.subscriptions = [];
      this.snapshots = new Map();
      this.timer = null;
      this.statusCallback = null;
      this.stopped = false;
      this.running = false;
      this.polling = false;
      this.pending = false;
    }

    on(type, config, callback) {
      if (type === "postgres_changes") {
        this.subscriptions.push({ config: config || {}, callback });
      }
      return this;
    }

    subscribe(statusCallback) {
      this.statusCallback = typeof statusCallback === "function" ? statusCallback : null;
      if (this.state.client) this.state.client.__channels.add(this);
      this.state.channels.add(this);
      this._start();
      return this;
    }

    _start() {
      if (this.running) return;
      this.running = true;
      if (this.statusCallback) this.statusCallback("SUBSCRIBED");
      if (VIEW) return;
      this._poll();
      this.timer = setInterval(() => this._poll(), 6000);
      if (typeof document.addEventListener === "function") {
        this._onVisible = () => { if (!document.hidden) this._poll(); };
        document.addEventListener("visibilitychange", this._onVisible);
      }
    }

    _stop() {
      this.stopped = true;
      this.running = false;
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      if (this._onVisible) document.removeEventListener("visibilitychange", this._onVisible);
      this.state.channels.delete(this);
      if (this.state.client) this.state.client.__channels.delete(this);
    }

    // A write made through this same client wakes its channels immediately so
    // the UI does not have to wait for the next polling tick.
    invalidate(table) {
      if (this.stopped) return;
      if (!this.subscriptions.some(item => item.config.table === table)) return;
      if (this.polling) {
        this.pending = true;
        return;
      }
      setTimeout(() => this._poll(), 0);
    }

    _rowKey(row) {
      return String((row && (row.id || row.user_id)) || "");
    }

    async _poll() {
      if (this.stopped || !this.state.token) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      if (this.polling) {
        this.pending = true;
        return;
      }
      this.polling = true;
      try {
        for (const subscription of this.subscriptions) {
          const table = subscription.config.table;
          if (!table) continue;
          const filterText = String(subscription.config.filter || "");
          const filterMatch = /^([A-Za-z0-9_]+)=eq\.(.+)$/.exec(filterText);
          let query = this.state.client.from(table).select("*");
          if (filterMatch) query = query.eq(filterMatch[1], decodeURIComponent(filterMatch[2]));
          const response = await query;
          if (response.error) {
            if (this.statusCallback) this.statusCallback("CHANNEL_ERROR");
            continue;
          }
          const rows = Array.isArray(response.data) ? response.data : [];
          const previous = this.snapshots.get(table) || new Map();
          const next = new Map();
          for (const row of rows) next.set(this._rowKey(row), row);
          for (const [key, row] of next) {
            const old = previous.get(key);
            if (!old) {
              this._fire(subscription, { eventType: "INSERT", new: row, old: {}, table, schema: "public" });
              continue;
            }
            const oldStamp = String(old.updated_at || old.updated || "");
            const newStamp = String(row.updated_at || row.updated || "");
            if (oldStamp !== newStamp) {
              this._fire(subscription, { eventType: "UPDATE", new: row, old, table, schema: "public" });
            }
          }
          for (const [key, row] of previous) {
            if (!next.has(key)) {
              this._fire(subscription, { eventType: "DELETE", new: {}, old: row, table, schema: "public" });
            }
          }
          this.snapshots.set(table, next);
          if (this.statusCallback) this.statusCallback("SUBSCRIBED");
        }
      } finally {
        this.polling = false;
        if (this.pending && !this.stopped) {
          this.pending = false;
          setTimeout(() => this._poll(), 0);
        }
      }
    }

    _fire(subscription, payload) {
      try {
        subscription.callback(payload);
      } catch (error) {
        console.warn("Mawaeidi realtime listener failed.", error);
      }
    }
  }

  // ------------------------------------------------------------------ client
  function createClient(url) {
    const st = createState();
    st.baseUrl = trimSlash(url || (typeof location !== "undefined" ? location.origin : ""));
    const recoveryToken = detectRecoveryToken();
    if (recoveryToken) {
      st.recovery = { token: recoveryToken, user: null };
      // Resolve the account behind the link before any auth-dependent query.
      request(st, "/api/mawaeidi/auth/recovery", { method: "POST", auth: false, body: { token: recoveryToken } })
        .then(data => {
          if (data && data.id) {
            st.recovery.user = mapUser({ id: data.id, email: data.email, user_metadata: { full_name: "" } });
            emit(st, "PASSWORD_RECOVERY", sessionFor(st, "recovery", st.recovery.user));
          }
        })
        .catch(() => { st.recovery = null; });
    }

    const stored = readStoredSession();
    if (stored && !st.recovery) writeStoredSession(st, stored.token, stored.user ? mapUser(stored.user) : null);

    const client = {
      __mawaeidiCompat: true,
      __channels: new Set(),
      supabaseUrl: st.baseUrl,
      supabaseKey: "",
      // Server capability flags (e.g. whether a password-reset email can be
      // sent), cached per client so the auth screens can ask before promising
      // an email that would never arrive.
      async meta() {
        if (!st.metaInfo) {
          st.metaInfo = request(st, "/api/mawaeidi/meta", { method: "GET", auth: false })
            .then(data => ({ mail_ready: Boolean(data && data.mail_ready) }))
            .catch(() => ({ mail_ready: false }));
        }
        return st.metaInfo;
      },
      from(table) { return new Query(table, st); },
      rpc(name, args) {
        return request(st, `/api/mawaeidi/rpc/${encodeURIComponent(name)}`, {
          method: "POST",
          body: args || {}
        })
          .then(data => ({ data, error: null }))
          .catch(error => ({ data: null, error: toError(error) }));
      },
      auth: createAuth(st),
      storage: { from(bucket) { return storageBucket(st, bucket); } },
      channel(name) { return new Channel(name || "mawaeidi-channel", st); },
      removeChannel(channel) {
        if (channel && typeof channel._stop === "function") channel._stop();
        return Promise.resolve("ok");
      },
      removeAllChannels() {
        for (const channel of Array.from(st.channels)) channel._stop();
        return Promise.resolve("ok");
      },
      async getChannels() { return Array.from(st.channels); }
    };

    client.functions = {
      async invoke(name, options = {}) {
        try {
          const data = await request(st, `/functions/v1/${encodeURIComponent(name)}`, {
            method: "POST",
            body: options.body === undefined ? {} : options.body
          });
          return { data, error: null };
        } catch (error) {
          const mapped = toError(error);
          return {
            data: mapped.details || null,
            error: Object.assign({}, mapped, {
              context: {
                json: async () => mapped.details || { error: mapped.message }
              }
            })
          };
        }
      }
    };

    st.client = client;
    return client;
  }

  window.supabase = { createClient, __mawaeidiCompat: true };
  window.MawaeidiBackend = { createClient, version: 1, view: VIEW ? { id: VIEW.id } : null };
})();
