import { useEffect, useState } from 'react';
import { LoginScreen } from './components/LoginScreen';
import { isPhoneClient } from './device';
import { DesktopApp } from './DesktopApp';
import { PhoneApp } from './PhoneApp';
import { useStayOnPage } from './portraitGestures';
import { useTrip } from './store';

export function App() {
  const { signedIn, doc } = useTrip();
  const [phone] = useState(isPhoneClient);
  useStayOnPage();
  useEffect(() => {
    document.title = signedIn ? doc.itinerary.title : '行程';
  }, [signedIn, doc.itinerary.title]);
  if (!signedIn) return <LoginScreen />;
  return phone ? <PhoneApp /> : <DesktopApp />;
}
