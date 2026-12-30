import type { ReviewFeed } from "./hooks/useReviewSection";

export const moreTasksOf = (feed: ReviewFeed) => ({
  total: feed.total,
  hasNextPage: feed.hasNextPage,
  isFetchingNextPage: feed.isFetchingNextPage,
  fetchNextPage: () => void feed.fetchNextPage(),
});
