import math
def gpu(clusters=128, lanes=128, ghz=2.5, bus=512, rate=28, watts=450):
    t=2*clusters*lanes*ghz/1000
    return dict(fp32_tflops=t, bandwidth_gbs=bus*rate/8, gflops_per_watt=t*1000/watts)
def cost(wafer=18000, area=600, yield_rate=.7, packaging=150, board=300):
    gross=max(0,math.floor(math.pi*150**2/area-math.pi*300/math.sqrt(2*area)))
    die=wafer/(gross*yield_rate)
    return dict(gross_dies=gross, expected_good_dies=gross*yield_rate, die_cost=die, finished_cost=die+packaging+board)
if __name__=='__main__':
    print(gpu()); print(cost())
