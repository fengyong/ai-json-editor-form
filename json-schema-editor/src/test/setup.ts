/**
 * Jest 测试设置
 * 
 * @author Kimi
 * @reviewer qoder
 */

// 设置测试超时
jest.setTimeout(10000);

// 全局测试前钩子
beforeAll(() => {
    // 可以在这里设置全局测试环境
});

// 全局测试后钩子
afterAll(() => {
    // 清理全局资源
});

// 每个测试前的钩子
beforeEach(() => {
    // 清理 mock
    jest.clearAllMocks();
});
