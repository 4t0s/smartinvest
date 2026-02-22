import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar, View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import OnboardingScreen    from './src/screens/OnboardingScreen';
import HomeScreen          from './src/screens/HomeScreen';
import InvestingQuizScreen from './src/screens/InvestingQuizScreen';
import StockDetailScreen   from './src/screens/StockDetailScreen';
import AnalystRatingsScreen from './src/screens/AnalystRatingsScreen';
import QRCodeScreen        from './src/screens/QRCodeScreen';
import { Colors }          from './src/theme';

const Stack = createNativeStackNavigator();

export default function App() {
  const [ready,     setReady]     = useState(false);
  const [onboarded, setOnboarded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('@si_onboarded').then(v => {
      setOnboarded(!!v);
      setReady(true);
    });
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={Colors.yellow} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg} />
      <Stack.Navigator
        initialRouteName={onboarded ? 'Home' : 'Onboarding'}
        screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }}
      >
        <Stack.Screen name="Onboarding"     component={OnboardingScreen} />
        <Stack.Screen name="Home"           component={HomeScreen} />
        <Stack.Screen name="InvestingQuiz"  component={InvestingQuizScreen} />
        <Stack.Screen name="StockDetail"    component={StockDetailScreen} />
        <Stack.Screen name="AnalystRatings" component={AnalystRatingsScreen} />
        <Stack.Screen name="QRCode"         component={QRCodeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}