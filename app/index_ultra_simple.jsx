import { Text, View } from "react-native";

export default function App() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#E6F4FE",
      }}
    >
      <Text style={{ fontSize: 24, color: "#002147" }}>Leo Aqua</Text>
      <Text style={{ fontSize: 16, color: "#666", marginTop: 10 }}>
        App is working! ✅
      </Text>
    </View>
  );
}
