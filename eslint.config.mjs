// 参考包在 package.json 声明了 lint 脚本与 @remotion/eslint-config-flat，
// 但 shared/ 未附 eslint 配置文件；补上以启用官方扁平配置。
import { config } from "@remotion/eslint-config-flat";

export default config;
