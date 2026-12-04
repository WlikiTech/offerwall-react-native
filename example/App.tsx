import React, { useEffect, useState } from 'react';
import { Button, SafeAreaView, ScrollView, StyleSheet, Text } from 'react-native';
import Rewardrail from '@rewardrail/react-native-offerwall';
// Written by scripts/sign-link.js (demo only). A real app asks ITS OWN SERVER for this link each time.
import link from './rewardrail.link.json';

export default function App(): React.JSX.Element {
  const [log, setLog] = useState<string[]>([]);
  const say = (line: string) => setLog((l) => [`${new Date().toLocaleTimeString()}  ${line}`, ...l]);

  useEffect(() => {
    Rewardrail.init(link.placementKey, link.endpoint ? { endpoint: link.endpoint } : {})
      .then(() => say(`init ok (native SDK ${Rewardrail.nativeSdkVersion()})`))
      .catch((e) => say(`init failed: ${String(e)}`));
  }, []);

  async function open() {
    try {
      await Rewardrail.setUser({ userId: link.userId, timestamp: link.timestamp, signature: link.signature });
    } catch (e) {
      say(`setUser failed: ${String(e)}`);
      return;
    }
    Rewardrail.showOfferwall({
      onShowed: () => say('showed'),
      onOfferStarted: (offerId) => say(`offer started: ${offerId}`),
      onClosed: () => say('closed: refresh the balance from your server here'),
      onFailed: (error) => say(`failed: ${error.code} ${error.message}`),
    });
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Rewardrail example</Text>
      <Text style={styles.note}>User {link.userId}</Text>
      <Button title="Earn coins" onPress={open} />
      <ScrollView style={styles.log}>
        {log.map((line, i) => (
          <Text key={i} style={styles.line}>{line}</Text>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, gap: 12 },
  title: { fontSize: 20, fontWeight: '600' },
  note: { color: '#475467' },
  log: { marginTop: 8 },
  line: { fontFamily: 'Menlo', fontSize: 12, paddingVertical: 2 },
});
