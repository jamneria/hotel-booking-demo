import { Alert, Platform } from 'react-native';

export interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface WebAlert {
  title: string;
  message?: string;
  buttons?: AlertButton[];
}

let listener: ((a: WebAlert) => void) | null = null;

/** Called by components/AlertHost, which draws the web dialog. */
export function setAlertListener(fn: ((a: WebAlert) => void) | null) {
  listener = fn;
}

/**
 * Cross-platform alert helper.
 *
 * react-native's Alert.alert does not display on web, and the browser's own
 * window.alert/confirm show the site address as the heading. On web this hands
 * the message to the in-app AlertHost dialog ("H&F HOTEL"); native uses Alert.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  if (listener) {
    listener({ title, message, buttons });
    return;
  }
  // AlertHost not mounted yet: never lose the message.
  window.alert(message ? `${title}\n\n${message}` : title);
  buttons?.[0]?.onPress?.();
}
