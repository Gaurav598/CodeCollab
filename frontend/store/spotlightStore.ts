import { create } from "zustand";

export interface SpotlightStateData {
  presenterId: string;
  presenterName: string;
  fileId?: string;
  filePath?: string;
  language?: string;
  lineNumber: number;
  column: number;
}

interface SpotlightStore {
  isPresenting: boolean;
  presenter: SpotlightStateData | null;
  followingUserId: string | null;
  setPresenting: (value: boolean) => void;
  setPresenter: (presenter: SpotlightStateData | null) => void;
  setFollowingUserId: (userId: string | null) => void;
  reset: () => void;
}

export const useSpotlightStore = create<SpotlightStore>((set) => ({
  isPresenting: false,
  presenter: null,
  followingUserId: null,
  setPresenting: (isPresenting) =>
    set((state) => ({
      isPresenting,
      followingUserId: isPresenting ? null : state.followingUserId,
    })),
  setPresenter: (presenter) =>
    set((state) => ({
      presenter,
      followingUserId:
        presenter && state.followingUserId === presenter.presenterId
          ? state.followingUserId
          : presenter === null
          ? null
          : state.followingUserId,
    })),
  setFollowingUserId: (followingUserId) => set({ followingUserId }),
  reset: () => set({ isPresenting: false, presenter: null, followingUserId: null }),
}));
