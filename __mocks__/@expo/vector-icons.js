const React = require("react");
const { Text } = require("react-native");

const createMockIcon = (family) => {
  const Icon = ({ name, size, color, ...rest }) =>
    React.createElement(
      Text,
      { accessibilityLabel: `${family}:${name}`, style: { fontSize: size, color }, ...rest },
      name
    );
  Icon.displayName = family;
  return Icon;
};

module.exports = {
  Ionicons: createMockIcon("Ionicons"),
  MaterialCommunityIcons: createMockIcon("MaterialCommunityIcons"),
};

