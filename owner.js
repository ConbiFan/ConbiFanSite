import {
  deleteComment,
  fetchReports,
  getClient,
  isOwnerUser,
  openConfirmDialog,
  resolveReport,
  signOutCurrentUser
} from "./site-interactions.js";

const status = document.querySelector("[data-owner-page-status]");
const email = document.querySelector("[data-owner-page-email]");
const loginForm = document.querySelector("[data-owner-login-form]");
const resetForm = document.querySelector("[data-owner-reset-form]");
const passwordInput = document.querySelector("[data-owner-password]");
const newPasswordInput = document.querySelector("[data-owner-new-password]");
const loginButton = document.querySelector("[data-owner-page-login]");
const signupButton = document.querySelector("[data-owner-page-signup]");
const resetButton = document.querySelector("[data-owner-page-reset]");
const savePasswordButton = document.querySelector("[data-owner-page-save-password]");
const logoutButton = document.querySelector("[data-owner-page-logout]");
const reportsStatus = document.querySelector("[data-owner-reports-status]");
const reportsList = document.querySelector("[data-owner-reports-list]");
const blogSection = document.querySelector("[data-owner-blog-section]");
const blogStatus = document.querySelector("[data-owner-blog-status]");
const blogForm = document.querySelector("[data-owner-blog-form]");
const blogIdInput = document.querySelector("[data-owner-blog-id]");
const blogTitleInput = document.querySelector("[data-owner-blog-title]");
const blogBodyInput = document.querySelector("[data-owner-blog-body]");
const blogPublishedInput = document.querySelector("[data-owner-blog-published]");
const blogSaveButton = document.querySelector("[data-owner-blog-save]");
const blogCancelButton = document.querySelector("[data-owner-blog-cancel]");
const blogList = document.querySelector("[data-owner-blog-list]");
const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "short",
  timeStyle: "short"
});

let recoveryMode = false;

function getConfig() {
  return window.CF_INTERACTIONS_CONFIG || {};
}

function formatDate(value) {
  try {
    return dateFormatter.format(new Date(value));
  } catch (error) {
    return "";
  }
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (typeof text === "string") {
    element.textContent = text;
  }
  return element;
}

function setReportStatus(text) {
  if (reportsStatus) {
    reportsStatus.textContent = text;
  }
}

function clearReportList() {
  if (reportsList) {
    reportsList.innerHTML = "";
  }
}

function renderStatus(message) {
  if (message) {
    status.textContent = message;
  }
}

function setBlogStatus(text) {
  if (blogStatus) {
    blogStatus.textContent = text;
  }
}

function resetBlogForm() {
  if (!blogForm) {
    return;
  }

  blogForm.reset();
  blogIdInput.value = "";
  blogPublishedInput.checked = true;
  blogSaveButton.textContent = "記事を保存";
  blogCancelButton.hidden = true;
}

function startEditPost(post) {
  if (!blogForm) {
    return;
  }

  blogIdInput.value = post.id;
  blogTitleInput.value = post.title;
  blogBodyInput.value = post.body;
  blogPublishedInput.checked = Boolean(post.published);
  blogSaveButton.textContent = "記事を更新";
  blogCancelButton.hidden = false;
  setBlogStatus("「" + post.title + "」を編集中。");
  blogForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadBlogPosts() {
  if (!blogList) {
    return;
  }

  blogList.innerHTML = "";
  setBlogStatus("記事を読み込んでいます...");

  try {
    const client = await getClient();
    const result = await client
      .from("blog_posts")
      .select("id, title, body, published, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (result.error) {
      throw result.error;
    }

    const posts = result.data || [];

    if (!posts.length) {
      setBlogStatus("まだ記事がありません。");
      return;
    }

    setBlogStatus("全 " + posts.length + " 件");
    posts.forEach(function (post) {
      blogList.appendChild(buildBlogCard(post));
    });
  } catch (error) {
    setBlogStatus("記事の読み込みに失敗しました: " + String(error.message || error));
  }
}

function buildBlogCard(post) {
  const card = createElement("article", "report-card");
  const head = createElement("div", "report-head");
  const title = createElement("div", "report-title", post.title);
  const time = createElement("div", "report-time", formatDate(post.created_at));
  const meta = createElement(
    "div",
    "report-meta",
    "状態: " + (post.published ? "公開中" : "非公開")
  );
  const bodyBox = createElement("div", "report-box", post.body);
  const actions = createElement("div", "report-actions");

  if (post.published) {
    const openLink = createElement("a", "secondary", "記事を開く");
    openLink.href = "blog-post.html?id=" + encodeURIComponent(post.id);
    actions.appendChild(openLink);
  }

  const editButton = createElement("button", "secondary", "編集");
  editButton.type = "button";
  editButton.addEventListener("click", function () {
    startEditPost(post);
  });

  const deleteButton = createElement("button", "danger", "削除");
  deleteButton.type = "button";
  deleteButton.addEventListener("click", async function () {
    const ok = await openConfirmDialog({
      body: "「" + post.title + "」を削除しますか？この操作は元に戻せません。",
      eyebrow: "削除",
      confirmText: "削除する",
      title: "記事を削除",
      tone: "danger"
    });

    if (!ok) {
      return;
    }

    deleteButton.disabled = true;
    setBlogStatus("記事を削除しています...");

    try {
      const client = await getClient();
      const result = await client.from("blog_posts").delete().eq("id", post.id);

      if (result.error) {
        throw result.error;
      }

      if (blogIdInput && blogIdInput.value === post.id) {
        resetBlogForm();
      }

      setBlogStatus("記事を削除しました。");
      await loadBlogPosts();
    } catch (error) {
      setBlogStatus("削除に失敗しました: " + String(error.message || error));
      deleteButton.disabled = false;
    }
  });

  actions.appendChild(editButton);
  actions.appendChild(deleteButton);
  head.appendChild(title);
  head.appendChild(time);
  card.appendChild(head);
  card.appendChild(meta);
  card.appendChild(bodyBox);
  card.appendChild(actions);
  return card;
}

async function signInWithPassword(password) {
  const config = getConfig();
  const client = await getClient();
  const result = await client.auth.signInWithPassword({
    email: config.ownerEmail,
    password: password
  });

  if (result.error) {
    throw result.error;
  }
}

async function sendPasswordReset() {
  const config = getConfig();
  const client = await getClient();
  const result = await client.auth.resetPasswordForEmail(config.ownerEmail, {
    redirectTo: config.ownerRedirectUrl || undefined
  });

  if (result.error) {
    throw result.error;
  }
}

async function signUpOwner(password) {
  const config = getConfig();
  const client = await getClient();
  const result = await client.auth.signUp({
    email: config.ownerEmail,
    password: password
  });

  if (result.error) {
    throw result.error;
  }

  return result.data;
}

function updateForms() {
  if (!loginForm || !resetForm) {
    return;
  }

  loginForm.hidden = recoveryMode;
  resetForm.hidden = !recoveryMode;
}

async function loadReports() {
  clearReportList();
  setReportStatus("通報一覧を読み込んでいます...");

  try {
    const reports = await fetchReports();
    const unresolved = reports.filter(function (report) {
      return !report.resolved_at;
    });

    if (!unresolved.length) {
      setReportStatus("未解決の通報はありません。");
      return;
    }

    setReportStatus("未解決 " + unresolved.length + " 件");
    unresolved.forEach(function (report) {
      reportsList.appendChild(buildReportCard(report));
    });
  } catch (error) {
    setReportStatus(String(error.message || error));
  }
}

function buildReportCard(report) {
  const card = createElement("article", "report-card");
  const head = createElement("div", "report-head");
  const title = createElement("div", "report-title", report.item_label || "対象不明");
  const time = createElement("div", "report-time", formatDate(report.created_at));
  const meta = createElement(
    "div",
    "report-meta",
    "ページ: " +
      report.page_path +
      "\n投稿者: " +
      report.comment_author +
      (report.comment_id ? "" : "\nコメントはすでに削除されています")
  );
  const reasonLabel = createElement("div", "label", "通報理由");
  const reasonBox = createElement("div", "report-box", report.reason);
  const bodyLabel = createElement("div", "label", "通報対象コメント");
  const bodyBox = createElement("div", "report-box", report.comment_body);
  const actions = createElement("div", "report-actions");
  const openLink = createElement("a", "secondary", "対象ページを開く");
  openLink.href = report.page_path || "index.html";

  const resolveButton = createElement("button", "secondary", "解決済みにする");
  resolveButton.type = "button";
  resolveButton.addEventListener("click", async function () {
    resolveButton.disabled = true;
    setReportStatus("通報を解決済みにしています...");

    try {
      await resolveReport(report.id);
      await loadReports();
    } catch (error) {
      setReportStatus(String(error.message || error));
      resolveButton.disabled = false;
    }
  });

  actions.appendChild(openLink);
  actions.appendChild(resolveButton);

  if (report.comment_id) {
    const deleteButton = createElement("button", "danger", "コメントを削除して解決");
    deleteButton.type = "button";
    deleteButton.addEventListener("click", async function () {
      const ok = await openConfirmDialog({
        body: "このコメントを削除し、この通報も解決済みにしますか？この操作は元に戻せません。",
        eyebrow: "削除",
        confirmText: "削除して解決",
        title: "コメントを削除",
        tone: "danger"
      });
      if (!ok) {
        return;
      }

      deleteButton.disabled = true;
      setReportStatus("コメント削除と通報解決を処理しています...");

      try {
        await deleteComment(report.comment_id);
        await resolveReport(report.id);
        await loadReports();
      } catch (error) {
        setReportStatus(String(error.message || error));
        deleteButton.disabled = false;
      }
    });
    actions.appendChild(deleteButton);
  }

  head.appendChild(title);
  head.appendChild(time);
  card.appendChild(head);
  card.appendChild(meta);
  card.appendChild(reasonLabel);
  card.appendChild(reasonBox);
  card.appendChild(bodyLabel);
  card.appendChild(bodyBox);
  card.appendChild(actions);
  return card;
}

async function refresh() {
  const config = getConfig();
  if (email) {
    email.textContent = config.ownerEmail || "(ownerEmail 未設定)";
  }
  if (blogSection) {
    blogSection.hidden = true;
  }

  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    renderStatus("site-interactions-config.js の Supabase 設定がまだ空です。");
    loginButton.disabled = true;
    signupButton.disabled = true;
    resetButton.disabled = true;
    logoutButton.disabled = true;
    clearReportList();
    setReportStatus("Supabase 設定をお待ちください。");
    return;
  }

  if (!config.ownerEmail) {
    renderStatus("ownerEmail が未設定です。ここにご自身のメールアドレスを設定するまで削除権限はご利用いただけません。");
    loginButton.disabled = true;
    signupButton.disabled = true;
    resetButton.disabled = true;
    logoutButton.hidden = true;
    clearReportList();
    setReportStatus("ownerEmail を設定すると通報一覧もご利用いただけます。");
    return;
  }

  const client = await getClient();
  const result = await client.auth.getUser();
  const user = result.data.user;

  if (isOwnerUser(user)) {
    renderStatus("オーナーとしてログインしています。このブラウザからコメント削除と通報確認をご利用いただけます。");
    logoutButton.hidden = false;
    logoutButton.disabled = false;
    if (blogSection) {
      blogSection.hidden = false;
    }
    if (!recoveryMode) {
      await loadReports();
      await loadBlogPosts();
    }
    return;
  }

  renderStatus(
    recoveryMode
      ? "再設定モードです。新しいパスワードを保存してから通常どおりログインしてください。"
      : "ownerEmail とパスワードでログインできます。初回は登録ボタンまたは再設定ボタンから開始できます。"
  );
  logoutButton.hidden = true;
  clearReportList();
  setReportStatus(
    recoveryMode ? "新しいパスワードを保存すると通報一覧を表示できます。" : "owner としてログインすると、ここに通報一覧が表示されます。"
  );
}

async function setupRecoveryListener() {
  const client = await getClient();
  client.auth.onAuthStateChange(function (event) {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      updateForms();
      renderStatus("再設定リンクを確認しました。新しいパスワードを入力して保存してください。");
      setReportStatus("パスワード再設定が完了するまで通報一覧は表示されません。");
    }
  });
}

document.addEventListener("DOMContentLoaded", function () {
  updateForms();

  setupRecoveryListener()
    .then(function () {
      return refresh();
    })
    .catch(function (error) {
      renderStatus(String(error.message || error));
      setReportStatus(String(error.message || error));
    });

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const password = passwordInput.value;

    loginButton.disabled = true;
    renderStatus("ログインしています...");

    try {
      await signInWithPassword(password);
      passwordInput.value = "";
      await refresh();
    } catch (error) {
      renderStatus(String(error.message || error));
    } finally {
      loginButton.disabled = false;
    }
  });

  signupButton.addEventListener("click", async function () {
    const password = passwordInput.value.trim();

    if (password.length < 8) {
      renderStatus("初回登録を行う場合は、先に8文字以上のパスワードをご入力ください。");
      return;
    }

    signupButton.disabled = true;
    renderStatus("初回登録を行っています...");

    try {
      const data = await signUpOwner(password);
      passwordInput.value = "";

      if (data.session) {
        renderStatus("登録が完了しました。このまま owner としてログインしています。");
        await refresh();
        return;
      }

      renderStatus(
        "登録リクエストは完了しましたが、すぐにはログインできていません。Supabase の Confirm email を一時的に OFF にしてから再度お試しください。"
      );
    } catch (error) {
      renderStatus(String(error.message || error));
    } finally {
      signupButton.disabled = false;
    }
  });

  resetButton.addEventListener("click", async function () {
    resetButton.disabled = true;
    renderStatus("再設定メールを送信しています...");

    try {
      await sendPasswordReset();
      renderStatus("再設定メールを送信しました。メール内のリンクから新しいパスワードを設定してください。");
    } catch (error) {
      renderStatus(String(error.message || error));
    } finally {
      resetButton.disabled = false;
    }
  });

  resetForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const newPassword = newPasswordInput.value.trim();

    if (newPassword.length < 8) {
      renderStatus("パスワードは8文字以上で設定してください。");
      return;
    }

    savePasswordButton.disabled = true;
    renderStatus("新しいパスワードを保存しています...");

    try {
      const client = await getClient();
      const result = await client.auth.updateUser({
        password: newPassword
      });

      if (result.error) {
        throw result.error;
      }

      newPasswordInput.value = "";
      recoveryMode = false;
      updateForms();
      renderStatus("パスワードを更新しました。次回からは通常どおりログインできます。");
      await refresh();
    } catch (error) {
      renderStatus(String(error.message || error));
    } finally {
      savePasswordButton.disabled = false;
    }
  });

  logoutButton.addEventListener("click", async function () {
    logoutButton.disabled = true;
    renderStatus("ログアウトしています...");

    try {
      await signOutCurrentUser();
      recoveryMode = false;
      updateForms();
      renderStatus("ログアウトしました。");
      await refresh();
    } catch (error) {
      renderStatus(String(error.message || error));
    } finally {
      logoutButton.disabled = false;
    }
  });

  if (blogForm) {
    blogCancelButton.addEventListener("click", function () {
      resetBlogForm();
      setBlogStatus("編集をやめました。");
    });

    blogForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const title = blogTitleInput.value.trim();
      const body = blogBodyInput.value;
      const published = blogPublishedInput.checked;
      const editingId = blogIdInput.value;

      if (!title) {
        setBlogStatus("タイトルを入れて。");
        return;
      }

      if (!body.trim()) {
        setBlogStatus("本文を入れて。");
        return;
      }

      blogSaveButton.disabled = true;
      setBlogStatus(editingId ? "記事を更新しています..." : "記事を投稿しています...");

      try {
        const client = await getClient();
        let result;

        if (editingId) {
          result = await client
            .from("blog_posts")
            .update({
              title: title,
              body: body,
              published: published,
              updated_at: new Date().toISOString()
            })
            .eq("id", editingId);
        } else {
          result = await client
            .from("blog_posts")
            .insert({ title: title, body: body, published: published })
            .select()
            .single();
        }

        if (result.error) {
          throw result.error;
        }

        resetBlogForm();
        setBlogStatus(editingId ? "記事を更新しました。" : "記事を投稿しました。");
        await loadBlogPosts();
      } catch (error) {
        setBlogStatus("保存に失敗しました: " + String(error.message || error));
      } finally {
        blogSaveButton.disabled = false;
      }
    });
  }
});
