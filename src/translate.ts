import { LaunchProps } from "@raycast/api";
import { launchWithSelection } from "./lib/selection";

const Command = async (props: LaunchProps<{ arguments: Arguments.Translate }>) => {
  await launchWithSelection("translate-result", props.arguments.text);
};

export default Command;
