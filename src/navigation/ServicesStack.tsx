// src/navigation/ServicesStack.tsx

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ServiceListScreen from '../screens/services/ServiceListScreen';

const Stack = createNativeStackNavigator();

export default function ServicesStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#fff' },
        headerTintColor: '#4F46E5',
      }}
    >
      <Stack.Screen
        name="ServiceList"
        component={ServiceListScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}