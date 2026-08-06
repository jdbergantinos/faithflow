// Turn a sermon's stored video_url into an embeddable player URL.
// Pure + framework-free so it runs on the server and the client.

export interface EmbedInfo {
  kind: "youtube" | "vimeo" | "facebook" | "link";
  embedUrl?: string;
  originalUrl: string;
}

export function parseVideoEmbed(url: string): EmbedInfo {
  const u = url.trim();

  const yt = u.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([\w-]{11})/,
  );
  if (yt) {
    return {
      kind: "youtube",
      embedUrl: `https://www.youtube.com/embed/${yt[1]}`,
      originalUrl: u,
    };
  }

  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) {
    return {
      kind: "vimeo",
      embedUrl: `https://player.vimeo.com/video/${vm[1]}`,
      originalUrl: u,
    };
  }

  if (/facebook\.com|fb\.watch/.test(u)) {
    return {
      kind: "facebook",
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        u,
      )}&show_text=false`,
      originalUrl: u,
    };
  }

  return { kind: "link", originalUrl: u };
}
