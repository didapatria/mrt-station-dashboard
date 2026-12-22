import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authService } from "@/services/auth.service";
import { publicSystemService } from "@/services/public.service";
import { useAuthStore } from "@/store/auth.store";
import { userKeys } from "@/hooks/use-users";

export const authKeys = {
  all: ["auth"] as const,
  profile: () => [...authKeys.all, "profile"] as const,
};

export function useProfile() {
  const { token } = useAuthStore();

  return useQuery({
    queryKey: authKeys.profile(),
    queryFn: async () => {
      const response = await authService.getProfile();
      return response.data!;
    },
    enabled: !!token,
  });
}

export function useLogin() {
  const { login } = useAuthStore();

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      login(email, password),
  });
}

export function useGoogleLogin() {
  const { googleLogin } = useAuthStore();

  return useMutation({
    mutationFn: (credential: string) => googleLogin(credential),
  });
}

export function useRegister() {
  const { register } = useAuthStore();

  return useMutation({
    mutationFn: ({
      name,
      email,
      password,
    }: {
      name: string;
      email: string;
      password: string;
    }) => register(name, email, password),
  });
}

export function useDemoLogin() {
  const { demoLogin } = useAuthStore();

  return useMutation({ mutationFn: demoLogin });
}

/** Which ways to sign in this server has open. */
export function useAccessOptions() {
  return useQuery({
    queryKey: [...authKeys.all, "access"],
    queryFn: publicSystemService.getAccess,
    retry: false,
  });
}

export function useLogout() {
  const { logout } = useAuthStore();
  const queryClient = useQueryClient();

  return () => {
    logout();
    queryClient.clear();
  };
}

export function useUpdateName() {
  const { updateUser } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => authService.updateName(name),
    onSuccess: (response) => {
      if (response.success && response.data) {
        updateUser({ name: response.data.name });
        queryClient.invalidateQueries({ queryKey: authKeys.profile() });
        queryClient.invalidateQueries({ queryKey: userKeys.lists() });
      }
    },
  });
}

export function useUpdateAvatar() {
  const { updateUser } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (avatarUrl: string) => authService.updateAvatar(avatarUrl),
    onSuccess: (response) => {
      if (response.success && response.data) {
        updateUser({ avatarUrl: response.data.avatarUrl });
        queryClient.invalidateQueries({ queryKey: authKeys.profile() });
        queryClient.invalidateQueries({ queryKey: userKeys.lists() });
      }
    },
  });
}
