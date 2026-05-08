import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PropertiesScreen from '../screens/properties/PropertiesScreen';
import PropertyDetailScreen from '../screens/properties/PropertyDetailScreen';
import UnitDetailScreen from '../screens/properties/UnitDetailScreen';

const Stack = createNativeStackNavigator();

export default function PropertiesStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Properties" component={PropertiesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: 'Building Detail' }} />
      <Stack.Screen name="UnitDetail" component={UnitDetailScreen} options={{ title: 'Unit Detail' }} />
    </Stack.Navigator>
  );
}