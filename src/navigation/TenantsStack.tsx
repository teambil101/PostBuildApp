// src/navigation/TenantsStack.tsx

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TenantsScreen from '../screens/tenants/TenantsScreen';
import TenantDetailScreen from '../screens/tenants/TenantDetailScreen';

type TenantsStackParamList = {
  Tenants: undefined;
  TenantDetail: { tenant: any };
};

const Stack = createNativeStackNavigator<TenantsStackParamList>();

export default function TenantsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#fff' },
        headerTintColor: '#211F1C',
      }}
    >
      <Stack.Screen
        name="Tenants"
        component={TenantsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TenantDetail"
        component={TenantDetailScreen}
        options={{ title: 'Tenant Details' }}
      />
    </Stack.Navigator>
  );
}