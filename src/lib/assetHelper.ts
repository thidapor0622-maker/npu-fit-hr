export function getAssetPath(path: string): string {
  if (!path) return '';
  // Convert Google Drive view/open links to direct viewable image links
  if (path.includes('drive.google.com')) {
    const fileIdMatch = path.match(/\/d\/([a-zA-Z0-9_-]+)/) || path.match(/id=([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${fileIdMatch[1]}`;
    }
  }
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${basePath}${cleanPath}`;
}
