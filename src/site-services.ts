type Analytics = { scriptUrl: string; domain: string };
type Comments = { repo: string; repoId: string; category: string; categoryId: string };

export const services: { analytics: Analytics | null; comments: Comments | null } = {
  analytics: null,
  comments: null,
};
