export interface NewsHeadlineItem {
  id: string;
  title: string;
  source: string;
  link: string;
  pubDate: string;
  formattedTime: string;
}

export interface NewsApiResponse {
  items: NewsHeadlineItem[];
  fetchedAt: string;
  fallback?: boolean;
}
