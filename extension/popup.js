const BASE_URL = "https://joblens.neuraldev.in";

let capturedSnapshot = null;

const el = (id) => document.getElementById(id);

function getBaseUrl() {
  return BASE_URL;
}

function showView(viewId) {
  ["view-loading", "view-auth", "view-invalid", "view-main"].forEach((id) => {
    el(id).classList.toggle("hidden", id !== viewId);
  });
}

function setBanner(type, message) {
  const banner = el("status-banner");
  if (!message) {
    banner.className = "banner hidden";
    banner.textContent = "";
    return;
  }
  banner.className = `banner ${type}`;
  banner.textContent = message;
}

/**
 * Runs inside the active browser tab to capture a clean DOM + JSON-LD snapshot
 * for Cheerio + LLM extraction on the backend.
 */
function capturePageSnapshot() {
  const clean = (str) =>
    (str || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const href = window.location.href.toLowerCase();

  let source = "Web Page";
  if (host.includes("linkedin.com")) source = "LinkedIn";
  else if (host.includes("indeed.com")) source = "Indeed";
  else if (host.includes("naukri.com")) source = "Naukri";
  else if (host.includes("greenhouse.io")) source = "Greenhouse";
  else if (host.includes("lever.co")) source = "Lever";
  else if (host.includes("myworkdayjobs.com")) source = "Workday";
  else if (host.includes("ashbyhq.com")) source = "Ashby";
  else if (host.includes("smartrecruiters.com")) source = "SmartRecruiters";
  else if (host.includes("glassdoor.")) source = "Glassdoor";
  else if (host.includes("wellfound.com")) source = "Wellfound";
  else if (host.includes("instahyre.com")) source = "Instahyre";
  else if (host.includes("workable.com")) source = "Workable";
  else if (host.includes("bamboohr.com")) source = "BambooHR";
  else if (host.includes("icims.com")) source = "iCIMS";
  else if (host.includes("jobvite.com")) source = "Jobvite";

  // Extract JSON-LD JobPosting blocks if present
  const jsonLd = [];
  document
    .querySelectorAll('script[type="application/ld+json"]')
    .forEach((script) => {
      try {
        const parsed = JSON.parse(script.textContent || "");
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          if (item && item["@type"] === "JobPosting") {
            jsonLd.push(item);
          }
        }
      } catch {
        // Ignore malformed JSON-LD
      }
    });

  // Scope to the primary job detail pane on two-pane job boards (especially LinkedIn)
  let rootEl = null;
  if (source === "LinkedIn") {
    const aboutHeading = Array.from(
      document.querySelectorAll("h1, h2, h3, h4, span, p")
    ).find((node) => clean(node.textContent).toLowerCase() === "about the job");

    // Walk up from "About the job" until the container also includes the top card ("Apply" / "Save")
    let semanticPane = aboutHeading || null;
    while (
      semanticPane &&
      semanticPane.parentElement &&
      semanticPane.parentElement !== document.body
    ) {
      const txt = semanticPane.innerText || "";
      if (/\b(Apply|Easy Apply)\b/i.test(txt) && /about the job/i.test(txt)) {
        break;
      }
      semanticPane = semanticPane.parentElement;
    }

    const validSemanticPane =
      semanticPane &&
      semanticPane !== document.body &&
      (semanticPane.innerText || "").length < 30000
        ? semanticPane
        : null;

    rootEl =
      validSemanticPane ||
      document.querySelector(".jobs-details__main-content") ||
      document.querySelector(".two-pane-serp-page__detail-view") ||
      document.querySelector(".jobs-search__job-details") ||
      document.querySelector(".scaffold-layout__detail") ||
      document.querySelector('[data-view-name="job-details"]') ||
      document.querySelector("main");
  } else {
    rootEl =
      document.querySelector('[data-testid="jobsearch-ViewJobSSR"]') ||
      document.querySelector("main") ||
      document.querySelector("article") ||
      document.body;
  }

  const targetEl = rootEl || document.body;

  // Clone and strip scripts/styles/svgs/navs before serializing HTML
  const clone = targetEl.cloneNode(true);
  clone
    .querySelectorAll(
      "script, style, noscript, svg, iframe, img, video, nav, footer"
    )
    .forEach((n) => n.remove());

  const rawHtml = (clone.innerHTML || "").slice(0, 180000);
  const rawText = clean(targetEl.innerText || targetEl.textContent || "").slice(
    0,
    40000
  );

  // Canonicalize LinkedIn search URLs with currentJobId
  let canonicalUrl = window.location.href;
  if (source === "LinkedIn") {
    const jobIdParam = new URLSearchParams(window.location.search).get(
      "currentJobId"
    );
    if (jobIdParam && /^\d+$/.test(jobIdParam)) {
      canonicalUrl = `https://www.linkedin.com/jobs/view/${jobIdParam}/`;
    }
  }

  // 3-Layer Job Site & Posting Eligibility Check
  const BLOCKED_HOSTS = [
    "google.",
    "bing.com",
    "duckduckgo.com",
    "youtube.com",
    "github.com",
    "gitlab.com",
    "stackoverflow.com",
    "reddit.com",
    "x.com",
    "twitter.com",
    "facebook.com",
    "instagram.com",
    "chatgpt.com",
    "claude.ai",
    "gemini.google.com",
    "mail.google.com",
    "localhost",
    "127.0.0.1",
  ];

  const KNOWN_ATS_OR_BOARDS = [
    "indeed.com",
    "naukri.com",
    "glassdoor.",
    "wellfound.com",
    "angel.co",
    "ziprecruiter.com",
    "monster.com",
    "dice.com",
    "instahyre.com",
    "hirist.",
    "foundit.",
    "shine.com",
    "timesjobs.com",
    "simplyhired.",
    "flexjobs.com",
    "remoteok.com",
    "weworkremotely.com",
    "otta.com",
    "himalayas.app",
    "greenhouse.io",
    "lever.co",
    "myworkdayjobs.com",
    "ashbyhq.com",
    "smartrecruiters.com",
    "icims.com",
    "jobvite.com",
    "bamboohr.com",
    "workable.com",
    "recruitee.com",
    "breezy.hr",
    "taleo.net",
    "successfactors.",
    "ultipro.com",
    "dayforcehcm.com",
    "jazzhr.com",
    "teamtailor.com",
    "personio.",
    "pinpointhq.com",
    "darwinbox.",
  ];

  let isValidJobPage = false;
  let detectionReason = "";

  const isBlockedHost = BLOCKED_HOSTS.some((b) => host.includes(b));
  if (isBlockedHost) {
    isValidJobPage = false;
    detectionReason =
      "This looks like a general website, not a job posting. Open a job board or company careers page.";
  } else if (host.includes("linkedin.com")) {
    isValidJobPage = path.startsWith("/jobs");
    if (!isValidJobPage) {
      detectionReason =
        "Open a LinkedIn Jobs page (/jobs/...) to capture a job posting.";
    }
  } else if (
    KNOWN_ATS_OR_BOARDS.some((d) => host.includes(d)) ||
    href.includes("rippling.com/jobs") ||
    href.includes("builtin.com/job")
  ) {
    isValidJobPage = true;
  } else if (
    /^(careers|jobs|job|talent|recruiting|apply|hire)\./i.test(host) ||
    /\/(careers|career|jobs|job|openings|positions|vacancies|requisition)(\/|$|\?)/i.test(
      path
    )
  ) {
    isValidJobPage = rawText.length >= 150;
  } else if (jsonLd.length > 0) {
    isValidJobPage = true;
  } else {
    const lowerText = rawText.toLowerCase();
    const hasApplySignal =
      /\b(apply now|easy apply|submit application|apply for this job|apply for this position)\b/i.test(
        lowerText
      );
    const jdKeywords = [
      "responsibilities",
      "qualifications",
      "requirements",
      "what you'll do",
      "about the role",
      "about the job",
      "experience",
    ].filter((kw) => lowerText.includes(kw));
    isValidJobPage = hasApplySignal && jdKeywords.length >= 2;
  }

  return {
    url: canonicalUrl,
    pageTitle: clean(document.title),
    source,
    jsonLd,
    rawHtml,
    rawText,
    isValidJobPage,
    detectionReason,
  };
}

async function captureFromActiveTab() {
  capturedSnapshot = null;
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      el("invalid-reason").textContent =
        "This browser tab is not a web page. Open a job posting on LinkedIn, Indeed, Naukri, or an official company careers page.";
      el("btn-force-capture").classList.add("hidden");
      showView("view-invalid");
      return;
    }
    el("btn-force-capture").classList.remove("hidden");

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: capturePageSnapshot,
    });

    const snapshot = results?.[0]?.result;
    if (!snapshot) return;

    capturedSnapshot = snapshot;
    el("job-source").textContent = snapshot.source || "Web Page";
    el("job-title").value = snapshot.pageTitle || snapshot.url;

    if (!snapshot.isValidJobPage) {
      el("invalid-reason").textContent =
        snapshot.detectionReason ||
        "Open a job posting on LinkedIn, Indeed, Naukri, Greenhouse, Lever, Workday, or an official company careers page to use JobLens.";
      showView("view-invalid");
      return;
    }

    showView("view-main");
  } catch {
    el("job-source").textContent = "Error";
    setBanner("error", "Could not read this page. Try refreshing the tab.");
  }
}

async function checkSessionAndCapture() {
  showView("view-loading");
  setBanner(null, "");

  try {
    const res = await fetch(`${getBaseUrl()}/api/extension/session`, {
      method: "GET",
      credentials: "include",
    });

    if (!res.ok) {
      showView("view-auth");
      return;
    }

    const data = await res.json();
    if (!data?.authenticated) {
      showView("view-auth");
      return;
    }

    const userLabel =
      data.user?.name || data.user?.email || "Signed in";
    el("user-label").textContent = userLabel;
    el("invalid-user-label").textContent = userLabel;

    await captureFromActiveTab();
  } catch {
    showView("view-auth");
  }
}

async function handleAddJob() {
  if (!capturedSnapshot) {
    setBanner("error", "No job page snapshot captured yet.");
    return;
  }

  const btn = el("btn-add");
  const statusEl = el("action-status");
  setBanner(null, "");

  // Smoothly exit button and reveal processing status
  btn.disabled = true;
  btn.classList.add("btn-exit");
  await new Promise((r) => setTimeout(r, 160));
  btn.classList.add("hidden");

  const STEPS = [
    "Scraping job details...",
    "Extracting skills & metadata...",
    "Saving to JobLens...",
  ];
  let stepIdx = 0;

  const renderProcessing = (text) => {
    statusEl.className = "action-status processing";
    statusEl.innerHTML = `<span class="mini-spinner" aria-hidden="true"></span><span>${text}</span>`;
  };

  renderProcessing(STEPS[0]);
  const stepTimer = setInterval(() => {
    stepIdx = Math.min(stepIdx + 1, STEPS.length - 1);
    const label = statusEl.querySelector("span:last-child");
    if (label) label.textContent = STEPS[stepIdx];
  }, 1100);

  try {
    const res = await fetch(`${getBaseUrl()}/api/extension/jobs`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(capturedSnapshot),
    });

    clearInterval(stepTimer);

    if (res.status === 401) {
      showView("view-auth");
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to save job");
    }

    if (data.alreadyAnalyzed) {
      statusEl.className = "action-status already";
      statusEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg><span>This job has already been analyzed in the past</span>`;
    } else {
      statusEl.className = "action-status added";
      statusEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg><span>Added to JobLens</span>`;
    }
  } catch (err) {
    clearInterval(stepTimer);
    statusEl.className = "action-status hidden";
    btn.classList.remove("hidden", "btn-exit");
    btn.disabled = false;
    setBanner(
      "error",
      err instanceof Error ? err.message : "Failed to save job"
    );
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  el("btn-login").addEventListener("click", () => {
    chrome.tabs.create({ url: `${getBaseUrl()}/` });
  });

  el("btn-recheck").addEventListener("click", () => {
    checkSessionAndCapture();
  });

  el("btn-dashboard").addEventListener("click", () => {
    chrome.tabs.create({ url: `${getBaseUrl()}/dashboard/analyze` });
  });

  el("btn-invalid-dashboard").addEventListener("click", () => {
    chrome.tabs.create({ url: `${getBaseUrl()}/dashboard/analyze` });
  });

  el("btn-force-capture").addEventListener("click", () => {
    if (capturedSnapshot) {
      showView("view-main");
    }
  });

  el("btn-add").addEventListener("click", handleAddJob);

  await checkSessionAndCapture();
});
