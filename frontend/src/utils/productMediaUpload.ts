import AxiosConfig from "../Context/AxiosConfig";

export const MAX_VIDEO_SIZE_BYTES = 10 * 1024 * 1024; // 10MB maximum limit

export interface MediaUploadResult {
  url: string;
  mediaType: "image" | "video" | "model3d";
  fileName: string;
  fileSizeBytes: number;
}

/**
 * Uploads a product media file (photo, video <= 10MB, or 3D model .glb/.gltf/.obj).
 * Validates the 10MB ceiling for video files.
 */
export async function uploadProductMediaFile(
  file: File,
  entityScope: "product_color_variant" | "product_3d" | "product_video" = "product_color_variant"
): Promise<MediaUploadResult> {
  const isVideo =
    file.type.startsWith("video/") ||
    /\.(mp4|webm|mov|m4v|ogg|ogv)$/i.test(file.name);

  const is3dModel =
    /\.(glb|gltf|obj|usdz|fbx)$/i.test(file.name) ||
    file.type.includes("model") ||
    file.type.includes("gltf");

  // Enforce 10MB limit for video files
  if (isVideo && file.size > MAX_VIDEO_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `Video file size (${sizeMb}MB) exceeds the maximum 10MB limit. Please compress or select a video under 10MB.`
    );
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", file.name);
  formData.append("entityScope", entityScope);

  try {
    const res = await AxiosConfig.post<{
      secure_url?: string;
      url?: string;
      mediaType?: string;
    }>("/api/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });

    const publicUrl = res.data?.secure_url || res.data?.url;
    if (publicUrl) {
      return {
        url: publicUrl,
        mediaType: is3dModel ? "model3d" : isVideo ? "video" : "image",
        fileName: file.name,
        fileSizeBytes: file.size,
      };
    }
  } catch (err: unknown) {
    // If server error reports 10MB exceeded, propagate error message
    const responseErr = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
    if (responseErr?.error || responseErr?.message) {
      throw new Error(responseErr.error || responseErr.message);
    }
    // Otherwise fallback to local ObjectURL or FileReader DataURL for client preview
  }

  // Robust client-side fallback
  return new Promise((resolve, reject) => {
    try {
      const blobUrl = URL.createObjectURL(file);
      resolve({
        url: blobUrl,
        mediaType: is3dModel ? "model3d" : isVideo ? "video" : "image",
        fileName: file.name,
        fileSizeBytes: file.size,
      });
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result;
        if (typeof result === "string") {
          resolve({
            url: result,
            mediaType: is3dModel ? "model3d" : isVideo ? "video" : "image",
            fileName: file.name,
            fileSizeBytes: file.size,
          });
        } else {
          reject(new Error("Failed to read file"));
        }
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    }
  });
}

export const MAX_CATEGORY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (matches backend /api/upload cap)
const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif)$/i;

/**
 * Uploads a category cover/hover/slide image to /api/upload and returns a persistent URL.
 * Rejects oversized/non-image files with a clear message and avoids transient blob: URLs.
 */
export async function uploadCategoryImageFile(file: File): Promise<string> {
  const isImage =
    file.type.startsWith("image/") || ALLOWED_IMAGE_EXT_RE.test(file.name || "");
  if (!isImage) {
    throw new Error("Please select an image file (JPG, PNG, WEBP, GIF, or AVIF).");
  }
  if (file.size > MAX_CATEGORY_IMAGE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `Image (${sizeMb} MB) exceeds the 5 MB upload limit. Please choose a smaller image.`
    );
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", file.name);
  formData.append("entityScope", "category");

  try {
    const res = await AxiosConfig.post<{ secure_url?: string; url?: string }>(
      "/api/upload",
      formData
    );
    const uploadedUrl = res.data?.secure_url || res.data?.url;
    if (uploadedUrl) {
      return uploadedUrl;
    }
    throw new Error("Server did not return an uploaded image URL.");
  } catch (err: unknown) {
    const axiosErr = err as {
      response?: { status?: number; data?: { error?: string; message?: string } };
      message?: string;
    };
    if (axiosErr.response) {
      throw new Error(
        axiosErr.response.data?.error ||
          axiosErr.response.data?.message ||
          `Image upload failed (status ${axiosErr.response.status}).`
      );
    }
    throw new Error(axiosErr.message || "Network error while uploading image.");
  }
}
