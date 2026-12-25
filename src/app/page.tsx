import { OnboardingScreen } from "@/components/onboarding-screen";
import { SplashScreen } from "@/components/splash-screen";

export default function Home() {
  return (
    <SplashScreen>
      <OnboardingScreen />
    </SplashScreen>
  );
}
