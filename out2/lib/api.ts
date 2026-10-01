import { InspectionResponse, OCRResultResponse, ComplianceResultResponse } from "@/types/api";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://api.packwise.dpdns.org"
).replace(/\/+$/, "");



export function getMediaUrl(path: string | undefined | null): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    // If on HTTPS and image URL starts with http://, convert to /uploads proxy to avoid mixed content block
    if (typeof window !== "undefined" && window.location.protocol === "https:" && path.startsWith("http://")) {
      const match = path.match(/uploads\/.+$/);
      if (match) return `/${match[0]}`;
    }
    return path;
  }
  let cleanPath = path.replace(/\\/g, "/");
  if (cleanPath.startsWith("/")) {
    cleanPath = cleanPath.slice(1);
  }
  return `${API_BASE_URL}/${cleanPath}`;
}


async function safeFetch(url: string, options: RequestInit = {}): Promise<Response> {
  try {
    const res = await fetch(url, options);
    return res;
  } catch (err: any) {
    const errStr = err?.message || String(err);
    if (
      errStr.includes("Failed to fetch") ||
      errStr.includes("NetworkError") ||
      errStr.includes("Load failed") ||
      errStr.includes("connection refused") ||
      errStr.includes("ERR_CONNECTION")
    ) {
      throw new Error(
        "Backend server is asleep or unreachable. Please verify the backend service is running and try again."
      );
    }
    throw new Error(errStr || "Network request failed. Please check your connection.");
  }
}

async function handleResponse<T>(res: Response, fallbackAction: string): Promise<T> {
  if (res.ok) {
    return res.json() as Promise<T>;
  }

  const status = res.status;
  let errorDetail = "";

  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      if (json?.error?.message) {
        errorDetail = json.error.message;
      } else if (json?.detail) {
        errorDetail = typeof json.detail === "string" ? json.detail : JSON.stringify(json.detail);
      } else if (json?.message) {
        errorDetail = json.message;
      }
    } catch {
      if (text && text.length < 250 && !text.includes("<!DOCTYPE") && !text.includes("<html")) {
        errorDetail = text;
      }
    }
  } catch {}

  if (status === 502 || status === 503 || status === 504) {
    throw new Error(
      errorDetail || "Backend service is currently sleeping or restarting. Please wait a moment and retry."
    );
  }

  if (status === 413) {
    throw new Error(
      errorDetail || "File is too large. The maximum permitted image upload size is 10 MB."
    );
  }

  if (status === 415 || status === 400) {
    throw new Error(
      errorDetail || "Invalid or unsupported image format. Please upload JPG, PNG, WebP, or AVIF files."
    );
  }

  if (status === 404) {
    throw new Error(errorDetail || "The requested inspection record or endpoint was not found.");
  }

  if (status >= 500) {
    throw new Error(
      errorDetail || `${fallbackAction}: Server encountered an internal error. Please try again with a clearer image.`
    );
  }

  throw new Error(errorDetail || `${fallbackAction} failed (HTTP ${status})`);
}

export const api = {
  uploadInspection: async (files: File[]): Promise<{ id: string }> => {
    if (!files || files.length === 0) {
      throw new Error("No image files selected. Please choose at least one packaging image.");
    }

    // Client-side preflight validation
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    for (const file of files) {
      if (!allowedTypes.includes(file.type) && !/\.(jpe?g|png|webp|avif)$/i.test(file.name)) {
        throw new Error(
          `Invalid file format for "${file.name}". Please upload standard JPG, PNG, or WebP images.`
        );
      }
      if (file.size === 0) {
        throw new Error(`File "${file.name}" is empty (0 bytes). Please select a valid photo.`);
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(`File "${file.name}" exceeds the 10 MB size limit.`);
      }
    }

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));

    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections`, {
      method: "POST",
      body: formData,
    });

    return handleResponse<{ id: string }>(res, "Image scan upload");
  },

  getInspections: async (): Promise<InspectionResponse[]> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections`, { cache: "no-store" });
    return handleResponse<InspectionResponse[]>(res, "Fetch inspections");
  },

  getInspection: async (id: string): Promise<InspectionResponse> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections/${id}`, { cache: "no-store" });
    return handleResponse<InspectionResponse>(res, "Fetch inspection details");
  },

  getOCR: async (id: string): Promise<OCRResultResponse> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections/${id}/ocr`, { cache: "no-store" });
    return handleResponse<OCRResultResponse>(res, "Fetch OCR results");
  },

  getCompliance: async (id: string): Promise<ComplianceResultResponse> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections/${id}/compliance`, { cache: "no-store" });
    return handleResponse<ComplianceResultResponse>(res, "Fetch compliance audit");
  },

  submitSupervisorDecision: async (
    id: string,
    payload: {
      decision: "APPROVE" | "DISMISS" | "ISSUE_NOTICE" | "ASSIGN";
      notes?: string;
      assigned_officer?: string;
      assigned_officer_role?: string;
    }
  ): Promise<any> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections/${id}/supervisor-decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res, "Submit supervisor decision");
  },

  sendChatMessage: async (messages: { role: string; content: string }[]): Promise<{ reply: string; model?: string }> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/chatbot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });
    return handleResponse<{ reply: string; model?: string }>(res, "Chatbot response");
  },

  getReportUrl: (id: string): string => {
    return `${API_BASE_URL}/api/v1/inspections/${id}/report`;
  },

  downloadReport: async (id: string, filename?: string): Promise<void> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/inspections/${id}/report`);
    if (!res.ok) {
      await handleResponse<any>(res, "Download report");
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `niyamak_report_PW${id.slice(0, 8).toUpperCase()}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  getEcommercePresets: async (): Promise<Array<{ id: string; name: string; marketplace: string; url: string }>> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/ecommerce/presets`);
    return handleResponse<Array<{ id: string; name: string; marketplace: string; url: string }>>(res, "Fetch e-commerce presets");
  },

  auditEcommerceListing: async (params: { url?: string; preset_id?: string; raw_html?: string; override_fields?: any }): Promise<any> => {
    const res = await safeFetch(`${API_BASE_URL}/api/v1/ecommerce/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    return handleResponse<any>(res, "E-commerce audit");
  },
};
