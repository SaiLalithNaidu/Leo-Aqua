/**
 * Product Detail Screen
 *
 * Purpose: Display complete product information and allow adding to cart
 *
 * Features:
 * - Display product details (name, price, description, images)
 * - Show related products from same category
 * - Add/remove from cart with quantity controls
 * - Inventory status display
 * - Navigation to cart
 *
 * @module ProductDetailScreen
 */

import { AntDesign, FontAwesome5 } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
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
import { useProductDetail } from "./hooks/useProductDetail";
import { InventoryService } from "./services/inventoryService";

// ==================== SUB-COMPONENTS ====================

/**
 * Product not found view
 */
const ProductNotFoundView = ({ onBack }) => (
  <View style={styles.errorContainer}>
    <FontAwesome5 name="exclamation-circle" size={48} color="#ef4444" />
    <Text style={styles.errorText}>Product not found</Text>
    <TouchableOpacity style={styles.backButton} onPress={onBack}>
      <Text style={styles.backButtonText}>Go Back</Text>
    </TouchableOpacity>
  </View>
);

/**
 * Product image gallery
 */
const ProductImageGallery = ({ product, theme }) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const images =
    product?.images?.length > 0 ? product.images : [product?.imageUrl || null];
  const imageUrl = images[selectedImageIndex];

  return (
    <View
      style={[
        styles.galleryContainer,
        { backgroundColor: theme.cardBackground },
      ]}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={styles.mainImage}
          resizeMode="contain"
        />
      ) : (
        <View
          style={[
            styles.mainImage,
            {
              backgroundColor: theme.inputBackground,
              justifyContent: "center",
              alignItems: "center",
            },
          ]}
        >
          <FontAwesome5 name="image" size={48} color={theme.textLight} />
        </View>
      )}

      {images.length > 1 && (
        <FlatList
          data={images}
          keyExtractor={(_, index) => `image-${index}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.thumbnailList}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              style={[
                styles.thumbnail,
                {
                  backgroundColor: theme.inputBackground,
                  borderColor:
                    selectedImageIndex === index ? theme.primary : theme.border,
                  borderWidth: 2,
                },
              ]}
              onPress={() => setSelectedImageIndex(index)}
            >
              <Image
                source={{ uri: item }}
                style={styles.thumbnailImage}
                resizeMode="cover"
              />
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

/**
 * Product info section
 */
const ProductInfo = ({ product, theme, stockStatus }) => {
  const isOutOfStock = stockStatus?.isOutOfStock || stockStatus?.quantity === 0;
  const lowStockThreshold = stockStatus?.lowStockThreshold || 5;
  const isLowStock = !isOutOfStock && stockStatus?.quantity < lowStockThreshold;

  return (
    <View
      style={[styles.infoContainer, { backgroundColor: theme.cardBackground }]}
    >
      {/* Title */}
      <Text style={[styles.productTitle, { color: theme.text }]}>
        {product?.title || "Product"}
      </Text>

      {/* Rating and Reviews */}
      {product?.rating && (
        <View style={styles.ratingContainer}>
          <View style={styles.ratingStars}>
            {[...Array(5)].map((_, i) => (
              <FontAwesome5
                key={i}
                name="star"
                size={14}
                color={
                  i < Math.floor(product.rating) ? "#fbbf24" : theme.textLight
                }
              />
            ))}
          </View>
          <Text style={[styles.reviewText, { color: theme.textSecondary }]}>
            {product.rating.toFixed(1)} ({product.reviews || 0} reviews)
          </Text>
        </View>
      )}

      {/* Price */}
      <View style={styles.priceContainer}>
        <Text style={[styles.price, { color: theme.primary }]}>
          ₹{product?.price || 0}
        </Text>
        {product?.originalPrice && product.originalPrice > product.price && (
          <>
            <Text
              style={[styles.originalPrice, { color: theme.textSecondary }]}
            >
              ₹{product.originalPrice}
            </Text>
            <Text style={[styles.discount, { color: "#10b981" }]}>
              {Math.round(
                ((product.originalPrice - product.price) /
                  product.originalPrice) *
                  100
              )}
              % OFF
            </Text>
          </>
        )}
      </View>

      {/* Stock Status */}
      <View style={styles.stockStatusContainer}>
        {isOutOfStock ? (
          <View style={[styles.stockBadge, { backgroundColor: "#fee2e2" }]}>
            <FontAwesome5 name="times-circle" size={14} color="#ef4444" />
            <Text style={[styles.stockText, { color: "#ef4444" }]}>
              Out of Stock
            </Text>
          </View>
        ) : isLowStock ? (
          <View style={[styles.stockBadge, { backgroundColor: "#fef3c7" }]}>
            <FontAwesome5 name="exclamation-circle" size={14} color="#f59e0b" />
            <Text style={[styles.stockText, { color: "#f59e0b" }]}>
              Only {stockStatus.quantity} left
            </Text>
          </View>
        ) : (
          <View style={[styles.stockBadge, { backgroundColor: "#dbeafe" }]}>
            <FontAwesome5 name="check-circle" size={14} color="#3b82f6" />
            <Text style={[styles.stockText, { color: "#3b82f6" }]}>
              In Stock
            </Text>
          </View>
        )}
      </View>

      {/* Description */}
      {product?.description && (
        <View style={styles.descriptionContainer}>
          <Text style={[styles.descriptionLabel, { color: theme.text }]}>
            Description
          </Text>
          <Text style={[styles.description, { color: theme.textSecondary }]}>
            {product.description}
          </Text>
        </View>
      )}

      {/* Additional Details */}
      {product?.details && Object.entries(product.details).length > 0 && (
        <View style={styles.detailsContainer}>
          <Text style={[styles.detailsLabel, { color: theme.text }]}>
            Details
          </Text>
          {Object.entries(product.details).map(([key, value]) => (
            <View key={key} style={styles.detailRow}>
              <Text style={[styles.detailKey, { color: theme.textSecondary }]}>
                {key}
              </Text>
              <Text style={[styles.detailValue, { color: theme.text }]}>
                {value}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

/**
 * Related products section
 */
const RelatedProducts = ({
  relatedProducts,
  theme,
  onProductPress,
  loading,
}) => {
  if (loading || relatedProducts.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.relatedContainer,
        { backgroundColor: theme.cardBackground },
      ]}
    >
      <Text style={[styles.relatedTitle, { color: theme.text }]}>
        Related Products
      </Text>
      <FlatList
        data={relatedProducts}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={true}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.relatedProductCard,
              { backgroundColor: theme.background },
            ]}
            onPress={() => onProductPress(item.id)}
            activeOpacity={0.8}
          >
            {item.imageUrl ? (
              <Image
                source={{ uri: item.imageUrl }}
                style={styles.relatedProductImage}
                resizeMode="cover"
              />
            ) : (
              <View
                style={[
                  styles.relatedProductImage,
                  { backgroundColor: theme.inputBackground },
                ]}
              >
                <FontAwesome5 name="image" size={24} color={theme.textLight} />
              </View>
            )}
            <Text
              style={[styles.relatedProductTitle, { color: theme.text }]}
              numberOfLines={2}
            >
              {item.title}
            </Text>
            <Text
              style={[styles.relatedProductPrice, { color: theme.primary }]}
            >
              ₹{item.price}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

/**
 * Cart action buttons
 */
const CartActionSection = ({
  product,
  theme,
  quantity,
  onAddToCart,
  onRemoveFromCart,
  isOutOfStock,
}) => {
  if (isOutOfStock) {
    return (
      <View
        style={[
          styles.cartSection,
          styles.outOfStockSection,
          { backgroundColor: theme.cardBackground, borderColor: theme.border },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.notifyButton,
            { backgroundColor: theme.inputBackground },
          ]}
          activeOpacity={0.7}
        >
          <FontAwesome5 name="bell" size={18} color={theme.primary} />
          <Text style={[styles.notifyButtonText, { color: theme.primary }]}>
            Notify Me
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (quantity === 0) {
    return (
      <View
        style={[
          styles.cartSection,
          { backgroundColor: theme.cardBackground, borderColor: theme.border },
        ]}
      >
        <TouchableOpacity
          style={[styles.addToCartButton, { backgroundColor: theme.primary }]}
          onPress={onAddToCart}
          activeOpacity={0.8}
        >
          <FontAwesome5 name="shopping-cart" size={18} color="#fff" />
          <Text style={styles.addToCartText}>Add to Cart</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.cartSection,
        { backgroundColor: theme.cardBackground, borderColor: theme.border },
      ]}
    >
      <View style={styles.quantityControlsLarge}>
        <TouchableOpacity
          style={[
            styles.quantityButtonLarge,
            { backgroundColor: theme.primary },
          ]}
          onPress={onRemoveFromCart}
          activeOpacity={0.8}
        >
          <FontAwesome5 name="minus" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={[styles.quantityTextLarge, { color: theme.text }]}>
          {quantity}
        </Text>
        <TouchableOpacity
          style={[
            styles.quantityButtonLarge,
            { backgroundColor: theme.primary },
          ]}
          onPress={onAddToCart}
          activeOpacity={0.8}
        >
          <FontAwesome5 name="plus" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={[
          styles.viewCartButton,
          { backgroundColor: theme.inputBackground },
        ]}
        onPress={() => {}}
        activeOpacity={0.7}
      >
        <Text style={[styles.viewCartText, { color: theme.primary }]}>
          View Cart
        </Text>
      </TouchableOpacity>
    </View>
  );
};

// ==================== MAIN COMPONENT ====================

export default function ProductDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { theme } = useTheme();
  const { addToCart, removeFromCart, getItemQuantity } = useCart();

  // Get product ID from route params
  const productId = params?.productId;

  // Use custom hook to load product and related products
  const { product, relatedProducts, loading, loadingRelated, error } =
    useProductDetail(productId);

  // Track inventory status
  const [stockStatus, setStockStatus] = useState(null);

  // Load stock status when product loads
  React.useEffect(() => {
    const loadStock = async () => {
      if (product?.id) {
        try {
          const stock = await InventoryService.getProductInventory(product.id);
          setStockStatus(stock || { quantity: 0, isOutOfStock: true });
        } catch (err) {
          console.error("Error loading stock:", err);
          setStockStatus({ quantity: 0, isOutOfStock: true });
        }
      }
    };

    loadStock();
  }, [product?.id]);

  const quantity = getItemQuantity(productId);
  const isOutOfStock = stockStatus?.isOutOfStock || stockStatus?.quantity === 0;

  const handleAddToCart = () => {
    if (product) {
      addToCart(product);
      Toast.show({
        type: "success",
        text1: "Added to Cart",
        text2: `${product.title} added to your cart`,
        position: "bottom",
        visibilityTime: 2000,
      });
    }
  };

  const handleRemoveFromCart = () => {
    removeFromCart(productId);
    Toast.show({
      type: "info",
      text1: "Removed from Cart",
      position: "bottom",
      visibilityTime: 1500,
    });
  };

  const handleRelatedProductPress = (relatedProductId) => {
    router.push({
      pathname: "/productDetail",
      params: { productId: relatedProductId },
    });
  };

  // Error state
  if (error) {
    return <ProductNotFoundView onBack={() => router.back()} />;
  }

  // Loading state
  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View
          style={[styles.header, { backgroundColor: theme.cardBackground }]}
        >
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
          >
            <AntDesign name="arrowleft" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>
        <View
          style={[
            styles.loadingContainer,
            { backgroundColor: theme.background },
          ]}
        >
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading product details...
          </Text>
        </View>
      </View>
    );
  }

  // Product not found
  if (!product) {
    return <ProductNotFoundView onBack={() => router.back()} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: theme.cardBackground, borderColor: theme.border },
        ]}
      >
        {/* <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <AntDesign name="arrowleft" size={24} color={theme.text} />
        </TouchableOpacity> */}
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          {product.title || "Product Detail"}
        </Text>
        {/* <View style={{ flexDirection: "row", marginLeft: 8 }}>
          <Text>|</Text>
          <Text style={[styles.headeAndDescription]}>
            {product.description
              ? product.description.substring(0, 10) + "..."
              : ""}
          </Text>
        </View> */}
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Product Image Gallery */}
        <ProductImageGallery product={product} theme={theme} />

        {/* Product Info */}
        <ProductInfo
          product={product}
          theme={theme}
          stockStatus={stockStatus}
        />

        {/* Related Products */}
        <RelatedProducts
          relatedProducts={relatedProducts}
          theme={theme}
          onProductPress={handleRelatedProductPress}
          loading={loadingRelated}
        />

        {/* Spacer */}
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Cart Action Section (Fixed at bottom) */}
      <CartActionSection
        product={product}
        theme={theme}
        quantity={quantity}
        onAddToCart={handleAddToCart}
        onRemoveFromCart={handleRemoveFromCart}
        isOutOfStock={isOutOfStock}
      />

      <Toast />
    </View>
  );
}

// ==================== STYLES ====================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    alignItems: "start",
    justifyContent: "flex-start",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 8,
    marginLeft: -8,
  },
  headeAndDescription: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
    fontSize: 12,
    color: "#666",
    paddingTop: 2,
    width: "auto",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "start",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 24,
    color: "#333",
    textAlign: "center",
  },
  backButton: {
    backgroundColor: "#3b82f6",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },

  // Gallery styles
  galleryContainer: {
    margin: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  mainImage: {
    width: "100%",
    height: 300,
    backgroundColor: "#f0f0f0",
  },
  thumbnailList: {
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  thumbnail: {
    width: 70,
    height: 70,
    borderRadius: 8,
    marginRight: 8,
    overflow: "hidden",
  },
  thumbnailImage: {
    width: "100%",
    height: "100%",
  },

  // Info styles
  infoContainer: {
    margin: 12,
    padding: 16,
    borderRadius: 12,
  },
  productTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  ratingStars: {
    flexDirection: "row",
    marginRight: 8,
  },
  reviewText: {
    fontSize: 12,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    flexWrap: "wrap",
  },
  price: {
    fontSize: 24,
    fontWeight: "bold",
    marginRight: 8,
  },
  originalPrice: {
    fontSize: 14,
    textDecorationLine: "line-through",
    marginRight: 8,
  },
  discount: {
    fontSize: 14,
    fontWeight: "600",
  },
  stockStatusContainer: {
    marginBottom: 12,
  },
  stockBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  stockText: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: "600",
  },
  descriptionContainer: {
    marginTop: 12,
  },
  descriptionLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    lineHeight: 20,
  },
  detailsContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  detailsLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  detailKey: {
    fontSize: 12,
    flex: 1,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: "500",
    textAlign: "right",
    flex: 1,
  },

  // Related products styles
  relatedContainer: {
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
  },
  relatedTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  relatedProductCard: {
    width: 140,
    marginRight: 12,
    borderRadius: 8,
    overflow: "hidden",
  },
  relatedProductImage: {
    width: "100%",
    height: 140,
    justifyContent: "center",
    alignItems: "center",
  },
  relatedProductTitle: {
    fontSize: 12,
    fontWeight: "500",
    padding: 8,
  },
  relatedProductPrice: {
    fontSize: 13,
    fontWeight: "bold",
    paddingHorizontal: 8,
    paddingBottom: 8,
  },

  // Cart section styles
  cartSection: {
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: "#fff",
  },
  outOfStockSection: {
    justifyContent: "center",
    alignItems: "center",
  },
  addToCartButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: "#3b82f6",
  },
  addToCartText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    marginLeft: 8,
  },
  notifyButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  notifyButtonText: {
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  quantityControlsLarge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    backgroundColor: "#f0f0f0",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  quantityButtonLarge: {
    width: 40,
    height: 40,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityTextLarge: {
    fontSize: 16,
    fontWeight: "600",
    minWidth: 40,
    textAlign: "center",
  },
  viewCartButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  viewCartText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
