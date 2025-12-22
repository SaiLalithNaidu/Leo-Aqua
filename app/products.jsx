/**
 * Products Screen
 *
 * Purpose: Display all products in a category (filtered by company and category)
 *
 * Features:
 * - Display products in 2-column grid
 * - Filter by company and category from route params
 * - Add/remove from cart with quantity controls
 * - Show inventory status
 * - Floating "View Cart" button
 * - Navigate to product detail on tap
 *
 * @module ProductsScreen
 */

import { FontAwesome5 } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { collection, getDocs, query, where } from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useCart } from "../contexts/CartContext";
import { useTheme } from "../contexts/ThemeContext";
import { db } from "../lib/firebase";
import { SkeletonProductGrid } from "./components/SkeletonLoader";
import { InventoryService } from "./services/inventoryService";

const ProductsScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { theme } = useTheme();
  const {
    addToCart,
    removeFromCart,
    getItemQuantity,
    getTotalItems,
    getTotal,
  } = useCart();

  // Extract route parameters
  const categoryId = params?.categoryId;
  const categoryName = params?.categoryName || "Products";
  const companyName = params?.companyName;

  // State management
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stockStatus, setStockStatus] = useState({});

  // Load stock status for all products
  const loadStockStatus = useCallback(async (productList) => {
    try {
      const productIds = productList.map((p) => p.id);
      const inventoryData = await InventoryService.getBatchProductInventory(
        productIds
      );

      // Create stock status map
      const stockData = {};
      productList.forEach((product) => {
        stockData[product.id] = inventoryData[product.id] || {
          quantity: 0,
          isOutOfStock: true,
          isLowStock: false,
          lowStockThreshold: 5,
        };
      });

      setStockStatus(stockData);
    } catch (error) {
      console.error("Error loading stock status:", error);
    }
  }, []);

  // Fetch products by category
  const fetchProductsByCategory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!categoryId) {
        setError("Category not specified");
        setLoading(false);
        return;
      }

      const productsRef = collection(db, "products");
      const q = query(productsRef, where("categoryId", "==", categoryId));

      const snapshot = await getDocs(q);
      const productsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      console.log(
        "📦 Products loaded:",
        productsData.length,
        "for category:",
        categoryId
      );
      setProducts(productsData);

      // Load stock status for all products
      if (productsData.length > 0) {
        await loadStockStatus(productsData);
      }
    } catch (err) {
      console.error("Error fetching products:", err);
      setError(err.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  }, [categoryId, loadStockStatus]);

  // Load products when component mounts or category changes
  useEffect(() => {
    fetchProductsByCategory();
  }, [categoryId, fetchProductsByCategory]);

  /**
   * Navigate to product detail
   */
  const handleProductPress = (product) => {
    router.push({
      pathname: "/productDetail",
      params: { productId: product.id },
    });
  };

  /**
   * Add product to cart
   */
  const handleAddToCart = (product) => {
    addToCart(product);
    Toast.show({
      type: "success",
      text1: "Added to Cart",
      text2: `${product.title} added to your cart`,
      position: "bottom",
      visibilityTime: 2000,
    });
  };

  /**
   * Remove product from cart
   */
  const handleRemoveFromCart = (productId) => {
    removeFromCart(productId);
    Toast.show({
      type: "info",
      text1: "Removed from Cart",
      position: "bottom",
      visibilityTime: 1500,
    });
  };

  /**
   * Render cart controls for a product
   */
  const renderCartControls = (item) => {
    const quantity = getItemQuantity(item.id);
    const stock = stockStatus[item.id];
    const isOutOfStock = stock?.isOutOfStock || stock?.quantity === 0;

    // Show out of stock badge
    if (isOutOfStock) {
      return (
        <View
          style={[styles.outOfStockBadge, { backgroundColor: theme.error }]}
        >
          <Text style={[styles.outOfStockText, { color: "#fff" }]}>
            OUT OF STOCK
          </Text>
        </View>
      );
    }

    if (quantity === 0) {
      return (
        <TouchableOpacity
          style={[styles.addToCartButton, { backgroundColor: theme.primary }]}
          onPress={() => handleAddToCart(item)}
          activeOpacity={0.8}
        >
          <Text style={[styles.addToCartText, { color: "#fff" }]}>
            ADD TO CART
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <View
        style={[
          styles.quantityControls,
          { backgroundColor: theme.iconBackground },
        ]}
      >
        <TouchableOpacity
          style={[styles.quantityButton, { backgroundColor: theme.primary }]}
          onPress={() => handleRemoveFromCart(item.id)}
          activeOpacity={0.8}
        >
          <FontAwesome5 name="minus" size={12} color="#fff" />
        </TouchableOpacity>
        <Text style={[styles.quantityText, { color: theme.text }]}>
          {quantity}
        </Text>
        <TouchableOpacity
          style={[styles.quantityButton, { backgroundColor: theme.primary }]}
          onPress={() => handleAddToCart(item)}
          activeOpacity={0.8}
        >
          <FontAwesome5 name="plus" size={12} color="#fff" />
        </TouchableOpacity>
      </View>
    );
  };

  /**
   * Render single product card
   */
  const renderProductCard = ({ item }) => {
    const stock = stockStatus[item.id];
    const isLowStock =
      !stock?.isOutOfStock && stock?.quantity < (stock?.lowStockThreshold || 5);

    return (
      <TouchableOpacity
        style={[styles.productCard, { backgroundColor: theme.cardBackground }]}
        onPress={() => handleProductPress(item)}
        activeOpacity={0.8}
      >
        {/* Product Image */}
        <View
          style={[
            styles.imageContainer,
            { backgroundColor: theme.inputBackground },
          ]}
        >
          {item.imageUrl ? (
            <Image
              source={{ uri: item.imageUrl }}
              style={styles.productImage}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.productImage,
                { justifyContent: "center", alignItems: "center" },
              ]}
            >
              <FontAwesome5 name="image" size={32} color={theme.textLight} />
            </View>
          )}

          {/* Stock Status Badge */}
          {stock?.isOutOfStock && (
            <View
              style={[
                styles.stockBadge,
                { backgroundColor: "rgba(239, 68, 68, 0.9)" },
              ]}
            >
              <Text style={styles.stockBadgeText}>OUT OF STOCK</Text>
            </View>
          )}
          {isLowStock && !stock?.isOutOfStock && (
            <View
              style={[
                styles.stockBadge,
                { backgroundColor: "rgba(245, 158, 11, 0.9)" },
              ]}
            >
              <Text style={styles.stockBadgeText}>{stock?.quantity} LEFT</Text>
            </View>
          )}
        </View>

        {/* Product Info */}
        <View
          style={[
            styles.infoContainer,
            { paddingHorizontal: 8, paddingTop: 8 },
          ]}
        >
          <Text
            style={[styles.productTitle, { color: theme.text }]}
            numberOfLines={2}
          >
            {item.title}
          </Text>

          {item.description && (
            <Text
              style={[
                styles.productDescription,
                { color: theme.textSecondary },
              ]}
              numberOfLines={1}
            >
              {item.description}
            </Text>
          )}

          <View style={[styles.priceContainer, { marginVertical: 4 }]}>
            <Text style={[styles.productPrice, { color: theme.primary }]}>
              ₹{item.price}
            </Text>
            {item.originalPrice && item.originalPrice > item.price && (
              <Text
                style={[styles.originalPrice, { color: theme.textSecondary }]}
              >
                ₹{item.originalPrice}
              </Text>
            )}
          </View>

          {stock?.quantity > 0 && !stock?.isOutOfStock && (
            <Text
              style={[styles.stockText, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {stock?.quantity} available
            </Text>
          )}
        </View>

        {/* Cart Controls */}
        <View style={{ paddingHorizontal: 8, paddingBottom: 8, paddingTop: 4 }}>
          {renderCartControls(item)}
        </View>
      </TouchableOpacity>
    );
  };

  // Loading state
  if (loading) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: true,
            headerTitle: categoryName,
            headerStyle: {
              backgroundColor: theme.cardBackground,
              height: 85,
            },
            headerTitleStyle: {
              fontSize: 18,
              fontWeight: "600",
              color: theme.text,
            },
            headerTintColor: theme.text,
            headerBackTitle: "Back",
          }}
        />
        <View style={[styles.container, { backgroundColor: theme.background }]}>
          <SkeletonProductGrid count={6} />
        </View>
      </>
    );
  }

  // Error state
  if (error) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: true,
            headerTitle: categoryName,
            headerStyle: {
              backgroundColor: theme.cardBackground,
            },
            headerTitleStyle: {
              fontSize: 18,
              fontWeight: "600",
              color: theme.text,
            },
            headerTintColor: theme.text,
          }}
        />
        <View style={[styles.center, { backgroundColor: theme.background }]}>
          <FontAwesome5
            name="exclamation-circle"
            size={48}
            color={theme.primary}
          />
          <Text
            style={[
              { marginTop: 16, textAlign: "center", paddingHorizontal: 20 },
              { color: theme.textSecondary },
            ]}
          >
            {error}
          </Text>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTitle: categoryName,
          headerStyle: {
            backgroundColor: theme.cardBackground,
            height: 85,
          },
          headerTitleStyle: {
            fontSize: 18,
            fontWeight: "600",
            color: theme.text,
          },
          headerTintColor: theme.text,
          headerBackTitle: "Back",
        }}
      />
      <View style={styles.screenContainer}>
        <ScrollView
          style={[styles.container, { backgroundColor: theme.background }]}
        >
          {/* Company and category info */}
          {companyName && (
            <View
              style={[
                styles.infoBar,
                {
                  backgroundColor: theme.cardBackground,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text
                style={[styles.companyText, { color: theme.textSecondary }]}
              >
                {companyName}
              </Text>
              <Text style={[styles.productCountText, { color: theme.text }]}>
                {products.length} product{products.length !== 1 ? "s" : ""}{" "}
                available
              </Text>
            </View>
          )}

          {/* Products Grid */}
          <FlatList
            data={products}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            scrollEnabled={false}
            contentContainerStyle={styles.gridContainer}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <FontAwesome5 name="inbox" size={48} color={theme.textLight} />
                <Text
                  style={[styles.emptyText, { color: theme.textSecondary }]}
                >
                  No products found in this category
                </Text>
              </View>
            }
            renderItem={renderProductCard}
          />

          <View style={{ height: 20 }} />
        </ScrollView>

        {/* Floating View Cart Button */}
        {getTotalItems() > 0 && (
          <TouchableOpacity
            style={[styles.viewCartButton, { backgroundColor: theme.primary }]}
            onPress={() => router.push("/(tabs)/cart")}
            activeOpacity={0.9}
          >
            <View style={styles.cartButtonLeft}>
              <View style={styles.cartItemBadge}>
                <Text
                  style={[styles.cartItemBadgeText, { color: theme.primary }]}
                >
                  {getTotalItems()}
                </Text>
              </View>
              <Text style={styles.viewCartText}>View Cart</Text>
            </View>
            <View style={styles.cartButtonRight}>
              <Text style={styles.cartTotalText}>₹{getTotal().toFixed(2)}</Text>
              <FontAwesome5 name="arrow-right" size={16} color="white" />
            </View>
          </TouchableOpacity>
        )}
      </View>

      <Toast />
    </>
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    position: "relative",
  },
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  infoBar: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  companyText: {
    fontSize: 12,
    marginBottom: 4,
  },
  productCountText: {
    fontSize: 14,
    fontWeight: "600",
  },
  gridContainer: {
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  gridRow: {
    justifyContent: "space-between",
    marginBottom: 12,
  },
  productCard: {
    width: "48%",
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imageContainer: {
    width: "100%",
    height: 160,
    position: "relative",
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  stockBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  stockBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
  },
  infoContainer: {
    paddingVertical: 8,
  },
  productTitle: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  productDescription: {
    fontSize: 11,
    marginTop: 2,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  productPrice: {
    fontSize: 14,
    fontWeight: "700",
  },
  originalPrice: {
    fontSize: 11,
    textDecorationLine: "line-through",
  },
  stockText: {
    fontSize: 11,
    marginTop: 2,
  },
  addToCartButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  addToCartText: {
    fontSize: 12,
    fontWeight: "600",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  quantityButton: {
    width: 24,
    height: 24,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    fontSize: 12,
    fontWeight: "600",
  },
  outOfStockBadge: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  outOfStockText: {
    fontSize: 12,
    fontWeight: "600",
  },
  emptyContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 14,
    marginTop: 12,
    textAlign: "center",
  },
  viewCartButton: {
    position: "absolute",
    bottom: 16,
    left: 12,
    right: 12,
    zIndex: 99,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  cartButtonLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cartItemBadge: {
    backgroundColor: "white",
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  cartItemBadgeText: {
    fontSize: 14,
    fontWeight: "700",
  },
  viewCartText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  cartButtonRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cartTotalText: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },
});

export default ProductsScreen;
